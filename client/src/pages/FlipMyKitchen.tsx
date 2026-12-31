import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronRight,
  Lock,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { FlipRoomSketch } from "@/components/flip/FlipRoomSketch";
import { FlipTestBanner } from "@/components/flip/FlipTestBanner";
import { FlipLayoutStage } from "@/components/flip/FlipLayoutStage";
import { FlipPhase3IntakeCard } from "@/components/flip/FlipPhase3IntakeCard";
import { FlipRefaceMaterialSelect } from "@/components/flip/FlipRefaceMaterialSelect";
import { useFlipRefaceMaterials } from "@/lib/flipRefaceMaterials";
import { FlipShapeWallLengths } from "@/components/flip/FlipShapeWallLengths";
import { FlipWallCard, type FlipPhotoSummary, type FlipWallDraft } from "@/components/flip/FlipWallCard";
import { FlipKitchenShapePicker } from "@/components/flip/FlipKitchenShapePicker";
import { FlipWallConnections } from "@/components/flip/FlipWallConnections";
import type {
  FlipProjectSummary,
  FlipProjectView,
  FlipServerWall,
} from "@/components/flip/flipProjectTypes";
import { trpc } from "@/lib/trpc";
import type { PreparedFlipPhoto } from "@/lib/flipPhotoUpload";
import { handOffDesignerContact } from "@/lib/designerReloadHandoff";
import {
  buildFlipDesignerHandoffPayload,
  detectWallInputWithAda,
  readFlipPhase3Intake,
  writeFlipDesignerHandoff,
  writeFlipPhase3Intake,
  type FlipPhase3Intake,
} from "@/lib/flipPhase3Quote";
import {
  flipDesignerRoomSize,
  flipRoomDimensionWalls,
  flipWallPersistFallback,
  flipWallPersistPayload,
  flipWallRoleBadge,
  formatInches,
  neutralizeFactoryFlipWalls,
  nextUnusedFlipWallType,
  normalizeFlipWallKind,
  parseInchInput,
  shouldNeutralizeFactoryFlipWalls,
  type FlipWallKind,
} from "@shared/flipMyKitchen";
import {
  FLIP_KITCHEN_SHAPE_LABELS,
  collectFlipVisionCornerHints,
  flipPerimeterWalls,
  flipShapeForDetection,
  flipShapeWallLimit,
  flipWallsForShape,
  inferFlipKitchenShape,
  inferFlipWallJoints,
  mergeFlipWallJoints,
  resolveFlipKitchenShape,
  suggestedFlipWallsForShape,
  type FlipKitchenShape,
  type FlipVisionCornerHint,
  type FlipWallJoint,
} from "@shared/flipKitchenShape";
import {
  readFlipKitchenShapeState,
  rememberFlipVisionCornerHints,
  writeFlipKitchenShapeState,
} from "@/lib/flipKitchenShapeStore";
import { flipDetectionFailureMessage } from "@/lib/flipAngleShot";

function wallToDraft(wall: {
  id: number;
  label: string;
  kind: FlipWallKind | string;
  lengthIn: number | null;
  tapeConfirmed: boolean;
}): FlipWallDraft {
  const kind = normalizeFlipWallKind(wall.kind, wall.label);
  return {
    id: wall.id,
    label: wall.label,
    kind,
    lengthText: wall.lengthIn != null ? formatInches(wall.lengthIn) : "",
    tapeConfirmed: wall.tapeConfirmed,
  };
}

function isUnsupportedWallKindError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /invalid|enum|kind|island|peninsula/i.test(message);
}

function statusLabel(status: FlipProjectSummary["status"]): string {
  if (status === "design_created") return "Opened in designer";
  if (status === "ready") return "Ready";
  return "In progress";
}

function friendlyDate(value: string | Date): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function LoadingPanel() {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
      <Spinner className="h-6 w-6" />
      Loading…
    </div>
  );
}

function UnavailablePanel() {
  return (
    <div className="container max-w-2xl py-20 text-center">
      <h1 className="font-serif text-3xl font-bold">This page is not available</h1>
      <p className="mt-3 text-sm text-muted-foreground">Flip My Kitchen is not open to this account right now.</p>
      <Button asChild className="mt-6" variant="outline">
        <Link href="/">Back to home</Link>
      </Button>
    </div>
  );
}

function FlipHeader() {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b88a3d]">Flip My Kitchen</p>
        <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">Measure your kitchen from photos.</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          Photograph each wall, type in the tape measurements, let the AI draft the layout,
          then correct every number. Your photos stay private and their location data is
          removed before saving.
        </p>
      </div>
      <Button asChild variant="outline">
        <Link href="/">Back to home</Link>
      </Button>
    </div>
  );
}

function flipCreateProjectInput(intake: FlipPhase3Intake) {
  return {
    isAda: intake.isAda,
    goal: intake.projectGoal,
    roomType: intake.roomType === "bathroom" ? "bathroom_vanity" : "kitchen",
    refaceMaterialId: intake.refaceMaterialId,
  };
}

function FlipProjectMaterialSettings({
  intake,
  onChange,
}: {
  intake: FlipPhase3Intake;
  onChange: (next: FlipPhase3Intake) => void;
}) {
  const { materials, supplierName } = useFlipRefaceMaterials();
  return (
    <FlipRefaceMaterialSelect
      id="flip-project-reface-material"
      testId="flip-project-reface-material"
      value={intake.refaceMaterialId}
      materials={materials}
      supplierName={supplierName}
      onChange={(refaceMaterialId) => onChange({ ...intake, refaceMaterialId })}
    />
  );
}

function FlipProjectPicker({
  intake,
  onCreated,
}: {
  intake: FlipPhase3Intake;
  onCreated: (id: number) => void;
}) {
  const utils = trpc.useUtils();
  const projects = trpc.flipMyKitchen.projects.list.useQuery(undefined, { retry: false });
  const createProject = trpc.flipMyKitchen.projects.create.useMutation({
    onError: (error) => toast.error(error.message || "Could not start a new Flip My Kitchen project."),
  });

  async function startProject() {
    try {
      const created = (await createProject.mutateAsync(
        flipCreateProjectInput(intake) as unknown as Record<string, never>,
      )) as { id: number };
      void utils.flipMyKitchen.projects.list.invalidate();
      onCreated(created.id);
    } catch (createError) {
      const message = createError instanceof Error ? createError.message : "";
      if (!/unrecognized|invalid|refaceMaterialId|isAda|goal|roomType/i.test(message)) {
        toast.error(message || "Could not start a new Flip My Kitchen project.");
        return;
      }
      try {
        const created = (await createProject.mutateAsync({} as unknown as Record<string, never>)) as { id: number };
        void utils.flipMyKitchen.projects.list.invalidate();
        onCreated(created.id);
      } catch (fallbackError) {
        toast.error(
          fallbackError instanceof Error
            ? fallbackError.message
            : "Could not start a new Flip My Kitchen project.",
        );
      }
    }
  }

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
      <Card>
        <CardHeader>
          <CardTitle className="font-serif text-2xl">Start with the room you already have</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-3 text-sm leading-6 text-muted-foreground">
            <p className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f4ead8] text-xs font-bold text-[#8b6427]">1</span>
              Photograph each wall. Wide or corner photos are fine — Flip slices multi-wall shots automatically.
            </p>
            <p className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f4ead8] text-xs font-bold text-[#8b6427]">2</span>
              Measure each wall with a tape measure and type the inches, including fractions such as 14 1/2.
            </p>
            <p className="flex gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#f4ead8] text-xs font-bold text-[#8b6427]">3</span>
              Check every number against its photo, then open the room in the existing designer.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-950">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Photos are stored privately. GPS and other location metadata are removed before saving, and you can delete any photo.</span>
          </div>
          <Button
            size="lg"
            onClick={() => void startProject()}
            disabled={createProject.isPending}
            data-testid="flip-start-project"
          >
            {createProject.isPending ? <Spinner className="mr-2 h-4 w-4" /> : <Camera className="mr-2 h-4 w-4" />}
            Start a new kitchen
          </Button>
          <p className="text-xs leading-5 text-muted-foreground">
            Choose the Innovation (Eagle) door material before photos. Reface estimates use that species&apos; planning sq-ft rate.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-serif text-2xl">Your kitchens</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {projects.isLoading ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Spinner className="h-4 w-4" /> Loading…
            </div>
          ) : projects.error ? (
            <p className="text-sm text-destructive">Could not load your kitchens: {projects.error.message}</p>
          ) : !projects.data || projects.data.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No Flip My Kitchen projects yet.</p>
          ) : (
            projects.data.map((project) => (
              <div key={project.id} className="rounded-lg border border-border p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{project.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {statusLabel(project.status)} · {friendlyDate(project.updatedAt)}
                    </p>
                  </div>
                  {project.isTest && <Badge variant="outline" className="border-amber-400 text-amber-800">TEST</Badge>}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/flip-my-kitchen?project=${project.id}`}>Continue</Link>
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function FlipProjectEditor({
  projectId,
  accessTestLabel,
  viewer,
  intake,
  onIntakeChange,
}: {
  projectId: number;
  accessTestLabel: boolean;
  viewer: {
    email?: string | null;
    name?: string | null;
    role?: string | null;
    pricingTier?: string | null;
  } | null;
  intake: FlipPhase3Intake;
  onIntakeChange: (next: FlipPhase3Intake) => void;
}) {
  const setLocation = useLocation()[1];
  const utils = trpc.useUtils();
  const projectQuery = trpc.flipMyKitchen.projects.get.useQuery({ id: projectId }, { retry: false });
  const saveMutation = trpc.flipMyKitchen.projects.save.useMutation();
  const updateProjectMutation = trpc.flipMyKitchen.projects.update.useMutation();
  const updateWallMutation = trpc.flipMyKitchen.projects.updateWall.useMutation();
  const addWallMutation = trpc.flipMyKitchen.projects.addWall.useMutation();
  const deleteWallMutation = trpc.flipMyKitchen.projects.deleteWall.useMutation();
  const uploadPhotoMutation = trpc.flipMyKitchen.projects.uploadPhoto.useMutation();
  const deletePhotoMutation = trpc.flipMyKitchen.projects.deletePhoto.useMutation();
  const detectWallMutation = trpc.flipMyKitchen.projects.detectWall.useMutation();
  const openDesignerMutation = trpc.flipMyKitchen.projects.openDesigner.useMutation();

  const [drafts, setDrafts] = useState<FlipWallDraft[]>([]);
  const [name, setName] = useState("");
  const [ceilingText, setCeilingText] = useState("");
  const [stage, setStage] = useState<"capture" | "check" | "layout">("capture");
  const [layoutBusy, setLayoutBusy] = useState(false);
  const [layoutDirty, setLayoutDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [clientAngleByWall, setClientAngleByWall] = useState<Record<number, boolean>>({});
  const [detectingWallIds, setDetectingWallIds] = useState<Set<number>>(() => new Set());
  const [detectWarnings, setDetectWarnings] = useState<Record<number, string>>({});
  const loadedProjectRef = useRef<number | null>(null);
  const draftsRef = useRef<FlipWallDraft[]>([]);
  draftsRef.current = drafts;
  const [pickedShape, setPickedShape] = useState<FlipKitchenShape | null>(null);
  const pickedShapeRef = useRef<FlipKitchenShape | null>(null);
  pickedShapeRef.current = pickedShape;
  const [wallJoints, setWallJoints] = useState<FlipWallJoint[]>([]);
  const [jointsCustomized, setJointsCustomized] = useState(false);
  const [visionHints, setVisionHints] = useState<FlipVisionCornerHint[]>([]);
  const intakeRef = useRef(intake);
  intakeRef.current = intake;
  const uploadGenerationRef = useRef(new Map<number, number>());
  const autoDetectStartedRef = useRef(new Map<number, number>());
  const autoDetectInFlightRef = useRef(new Set<number>());
  const pendingAutoDetectRef = useRef(new Map<number, number>());

  const projectData = projectQuery.data as unknown as FlipProjectView | undefined;

  async function persistRefaceMaterial(refaceMaterialId: string) {
    try {
      await updateProjectMutation.mutateAsync({
        id: projectId,
        refaceMaterialId,
      } as unknown as { id: number });
    } catch {
      try {
        await saveMutation.mutateAsync({
          id: projectId,
          refaceMaterialId,
          walls: draftsRef.current.map((wall) => ({
            id: wall.id,
            label: wall.label,
            kind: wall.kind,
            lengthIn: wall.lengthText.trim() ? parseInchInput(wall.lengthText) : null,
            tapeConfirmed: wall.tapeConfirmed,
          })),
        } as unknown as { id: number; walls: never[] });
      } catch {
        /* local intake already saved */
      }
    }
  }

  useEffect(() => {
    if (!projectData || projectData.project.id !== projectId) return;
    if (loadedProjectRef.current === projectId) return;
    loadedProjectRef.current = projectId;
    const loadedWalls = shouldNeutralizeFactoryFlipWalls(projectData.walls)
      ? neutralizeFactoryFlipWalls(projectData.walls)
      : projectData.walls;
    const nextDrafts = loadedWalls.map(wallToDraft);
    draftsRef.current = nextDrafts;
    setDrafts(nextDrafts);
    if (loadedWalls !== projectData.walls) {
      for (const wall of loadedWalls) {
        void persistWallIdentity(wall.id, { kind: "other", label: wall.label });
      }
    }
    setName(projectData.project.name);
    setCeilingText(projectData.project.ceilingHeightIn != null ? formatInches(projectData.project.ceilingHeightIn) : "");
    const storedShape = readFlipKitchenShapeState(projectId);
    setPickedShape(storedShape.shape);
    setWallJoints(storedShape.joints);
    setJointsCustomized(storedShape.jointsCustomized);
    setVisionHints(
      mergeLoadedVisionHints(projectId, projectData),
    );
    setStage("capture");
    setError(null);
  }, [projectData, projectId]);

  const inferredShape = useMemo(() => inferFlipKitchenShape(drafts), [drafts]);
  const resolvedShape = resolveFlipKitchenShape(pickedShape, drafts);
  const photoByWall = useMemo(() => {
    const map = new Map<number, FlipPhotoSummary>();
    for (const wall of projectData?.walls ?? []) {
      if (wall.photos[0]) map.set(wall.id, wall.photos[0]);
    }
    return map;
  }, [projectData]);
  // An L has two walls, so only two are shown. Extra walls are kept, not deleted, in case the shape changes.
  const shapeDrafts = useMemo(
    () => flipWallsForShape(pickedShape, drafts, (wall) => photoByWall.has(wall.id)),
    [drafts, pickedShape, photoByWall],
  );
  const shapeDetectInput = () => flipShapeForDetection(pickedShapeRef.current, draftsRef.current);
  const resolvedJoints = useMemo(() => {
    const inferred = inferFlipWallJoints(resolvedShape, shapeDrafts, visionHints);
    return mergeFlipWallJoints(shapeDrafts, inferred, wallJoints, jointsCustomized);
  }, [shapeDrafts, resolvedShape, wallJoints, jointsCustomized, visionHints]);

  function mergeLoadedVisionHints(id: number, data: FlipProjectView): FlipVisionCornerHint[] {
    const fromProject = collectFlipVisionCornerHints({ walls: data.walls });
    return rememberFlipVisionCornerHints(id, fromProject);
  }

  function rememberDetectionVision(wallId: number, result: FlipProjectView) {
    const incoming = collectFlipVisionCornerHints({
      walls: result.walls,
      detectedWallId: wallId,
      adjacentWalls: result.adjacentWalls,
      cornerAngleDeg: result.cornerAngleDeg,
    });
    setVisionHints(rememberFlipVisionCornerHints(projectId, incoming));
  }

  function persistShapeState(
    nextShape: FlipKitchenShape | null,
    nextJoints: FlipWallJoint[],
    customized: boolean,
  ) {
    writeFlipKitchenShapeState(projectId, {
      shape: nextShape,
      joints: nextJoints,
      jointsCustomized: customized,
    });
  }

  const serverWallById = useMemo(() => {
    const map = new Map<number, FlipServerWall>();
    for (const wall of projectData?.walls ?? []) map.set(wall.id, wall);
    return map;
  }, [projectData]);

  function setWallClientAngleShot(wallId: number, angled: boolean) {
    setClientAngleByWall((current) => ({ ...current, [wallId]: angled }));
  }

  const parsedById = useMemo(() => {
    const map = new Map<number, number | null>();
    for (const wall of drafts) {
      const text = wall.lengthText.trim();
      map.set(wall.id, text ? parseInchInput(text) : null);
    }
    return map;
  }, [drafts]);

  // Walls without a photo are skipped automatically; they never need attention.
  const needsAttention = (wall: FlipWallDraft) => {
    if (!photoByWall.has(wall.id)) return false;
    const length = parsedById.get(wall.id);
    return length == null || length <= 0;
  };

  const checkDrafts = useMemo(
    () => [...shapeDrafts].sort((a, b) => Number(needsAttention(b)) - Number(needsAttention(a))),
    [shapeDrafts, photoByWall, parsedById],
  );

  const dimensionWalls = useMemo(() => flipRoomDimensionWalls(shapeDrafts), [shapeDrafts]);
  const width = dimensionWalls.widthWall ? parsedById.get(dimensionWalls.widthWall.id) ?? null : null;
  const depth = dimensionWalls.depthWall ? parsedById.get(dimensionWalls.depthWall.id) ?? null : null;
  // Empty walls (no photo) are bypassed everywhere; only photographed walls count.
  const wallsWithPhotos = shapeDrafts.filter((wall) => photoByWall.has(wall.id));
  const emptyWalls = shapeDrafts.filter((wall) => !photoByWall.has(wall.id));
  const hasPositiveLength = (wall: FlipWallDraft) => {
    const length = parsedById.get(wall.id);
    return length != null && length > 0;
  };
  // Tape confirmation is optional: a photographed wall is ready once it has a
  // positive length (typed by the customer or auto-filled by the photo estimator).
  const photographedWallsMissingLength = wallsWithPhotos.filter((wall) => !hasPositiveLength(wall));
  const canOpen = wallsWithPhotos.length >= 1 && photographedWallsMissingLength.length === 0;
  // Room outline: when only one axis has a known length, fall back to 120 in for the other.
  const photographedLengths = wallsWithPhotos.filter(hasPositiveLength).map((wall) => parsedById.get(wall.id) as number);
  const sketchWidth =
    width != null && width > 0
      ? width
      : canOpen
        ? photographedLengths[0] ?? 120
        : null;
  const sketchDepth = depth != null && depth > 0 ? depth : canOpen ? 120 : null;
  const skippedWallsNote =
    wallsWithPhotos.length > 0 && emptyWalls.length > 0
      ? `${emptyWalls.length} wall(s) without photos will be skipped automatically — no need to delete them.`
      : null;

  const mismatchWarnings = useMemo(() => {
    const warnings: string[] = [];
    const compare = (aKind: FlipWallKind, bKind: FlipWallKind, aLabel: string, bLabel: string) => {
      const a = drafts.find((wall) => wall.kind === aKind);
      const b = drafts.find((wall) => wall.kind === bKind);
      const aLength = a ? parsedById.get(a.id) ?? null : null;
      const bLength = b ? parsedById.get(b.id) ?? null : null;
      if (aLength == null || bLength == null || aLength <= 0 || bLength <= 0) return;
      const diff = Math.abs(aLength - bLength);
      if (diff <= Math.max(1, Math.max(aLength, bLength) * 0.03)) return;
      warnings.push(
        `${aLabel} is ${formatInches(aLength)}" and ${bLabel} is ${formatInches(bLength)}". Check both numbers if this is a rectangular room.`,
      );
    };
    compare("back", "front", "Back Wall", "Front Sink Wall");
    compare("left", "right", "Left Wall", "Right Wall");
    return warnings;
  }, [drafts, parsedById]);

  async function refreshProject() {
    await utils.flipMyKitchen.projects.get.invalidate({ id: projectId });
    await utils.flipMyKitchen.projects.list.invalidate();
  }

  function patchWall(wallId: number, patch: Partial<FlipWallDraft>) {
    setError(null);
    setDrafts((current) => {
      const next = current.map((wall) => (wall.id === wallId ? { ...wall, ...patch } : wall));
      draftsRef.current = next;
      return next;
    });
  }

  function wallsForSave(source: FlipWallDraft[], identityOverride?: { wallId: number; kind: FlipWallKind; label: string }) {
    return source.map((wall) => {
      const identity =
        identityOverride && identityOverride.wallId === wall.id
          ? identityOverride
          : flipWallPersistPayload(wall.kind, wall.label);
      const text = wall.lengthText.trim();
      const lengthIn = text ? parseInchInput(text) : null;
      return {
        id: wall.id,
        label: identity.label,
        kind: identity.kind,
        lengthIn,
        tapeConfirmed: wall.tapeConfirmed,
      };
    });
  }

  async function persistWallIdentity(wallId: number, patch?: Partial<FlipWallDraft>) {
    const current = draftsRef.current.find((wall) => wall.id === wallId);
    if (!current) return;
    const nextWall = { ...current, ...patch };
    const payload = flipWallPersistPayload(nextWall.kind, nextWall.label);
    const fallback = flipWallPersistFallback(nextWall.kind, nextWall.label);

    const tryUpdateWall = async (kind: FlipWallKind, label: string) => {
      await updateWallMutation.mutateAsync({
        projectId,
        wallId,
        kind,
        label,
      });
    };

    const trySaveWalls = async (kind: FlipWallKind, label: string) => {
      const walls = wallsForSave(draftsRef.current, { wallId, kind, label });
      await saveMutation.mutateAsync({
        id: projectId,
        walls,
      });
    };

    const attempts: Array<{ kind: FlipWallKind; label: string }> = [payload];
    if (fallback) attempts.push(fallback);

    let lastError: unknown = null;
    for (const attempt of attempts) {
      try {
        await tryUpdateWall(attempt.kind, attempt.label);
        return;
      } catch (updateError) {
        lastError = updateError;
      }
      try {
        await trySaveWalls(attempt.kind, attempt.label);
        return;
      } catch (saveError) {
        lastError = saveError;
      }
    }
    if (lastError) {
      const message = lastError instanceof Error ? lastError.message : "The wall type could not be saved.";
      toast.error(message);
    }
  }

  async function saveDrafts(): Promise<boolean> {
    try {
      const walls = drafts.map((wall) => {
        const identity = flipWallPersistPayload(wall.kind, wall.label);
        const label = identity.label;
        const text = wall.lengthText.trim();
        const lengthIn = text ? parseInchInput(text) : null;
        if (text && (lengthIn == null || lengthIn <= 0)) {
          throw new Error(`${label}: enter inches, for example 70 1/4.`);
        }
        if (wall.tapeConfirmed && lengthIn == null) {
          throw new Error(`${label}: enter a tape measurement before checking it.`);
        }
        return {
          id: wall.id,
          label,
          kind: identity.kind,
          lengthIn,
          tapeConfirmed: wall.tapeConfirmed,
        };
      });
      const ceilingTrim = ceilingText.trim();
      const ceilingHeightIn = ceilingTrim ? parseInchInput(ceilingTrim) : null;
      if (ceilingTrim && (ceilingHeightIn == null || ceilingHeightIn <= 0)) {
        throw new Error("Enter the ceiling height in inches, or leave it blank.");
      }
      let saved: FlipProjectView;
      try {
        saved = (await saveMutation.mutateAsync({
          id: projectId,
          name: name.trim() || "My kitchen",
          ceilingHeightIn,
          refaceMaterialId: intakeRef.current.refaceMaterialId,
          walls,
        } as unknown as { id: number; name: string; ceilingHeightIn: number | null; walls: typeof walls })) as unknown as FlipProjectView;
      } catch (saveError) {
        const needsFallback = walls.some((wall) => flipWallPersistFallback(wall.kind, wall.label));
        if (!needsFallback || !isUnsupportedWallKindError(saveError)) throw saveError;
        const fallbackWalls = walls.map((wall) => {
          const fallback = flipWallPersistFallback(wall.kind, wall.label);
          return fallback ? { ...wall, kind: fallback.kind, label: fallback.label } : wall;
        });
        saved = (await saveMutation.mutateAsync({
          id: projectId,
          name: name.trim() || "My kitchen",
          ceilingHeightIn,
          walls: fallbackWalls,
        })) as unknown as FlipProjectView;
      }
      setDrafts(saved.walls.map(wallToDraft));
      setName(saved.project.name);
      setCeilingText(saved.project.ceilingHeightIn != null ? formatInches(saved.project.ceilingHeightIn) : "");
      setError(null);
      await refreshProject();
      return true;
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : "The measurements could not be saved.";
      setError(message);
      toast.error(message);
      return false;
    }
  }

  async function goToCheck() {
    if (await saveDrafts()) setStage("check");
  }

  async function goToLayout() {
    if (await saveDrafts()) setStage("layout");
  }

  async function saveKitchenShape() {
    try {
      await updateProjectMutation.mutateAsync({ id: projectId, ...shapeDetectInput() } as unknown as { id: number });
      await refreshProject();
    } catch {
      /* the shape also goes along with every photo that is read */
    }
  }

  async function saveWallLengths() {
    const walls = wallsForSave(draftsRef.current);
    if (draftsRef.current.some((wall, index) => wall.lengthText.trim() && !((walls[index]!.lengthIn ?? 0) > 0))) return;
    try {
      await saveMutation.mutateAsync({ id: projectId, walls });
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : "The wall lengths could not be saved.");
    }
  }

  async function applyKitchenShape(shape: FlipKitchenShape) {
    setPickedShape(shape);
    pickedShapeRef.current = shape;
    const suggestions = suggestedFlipWallsForShape(shape, draftsRef.current.length);
    const current = [...draftsRef.current];
    const nextDrafts = current.map((wall, index) => {
      const suggestion = suggestions[index];
      if (!suggestion) return wall;
      return { ...wall, kind: suggestion.kind, label: suggestion.label };
    });
    draftsRef.current = nextDrafts;
    setDrafts(nextDrafts);
    for (const wall of nextDrafts) {
      const previous = current.find((item) => item.id === wall.id);
      if (!previous || previous.kind !== wall.kind || previous.label !== wall.label) {
        void persistWallIdentity(wall.id, { kind: wall.kind, label: wall.label });
      }
    }
    while (draftsRef.current.length < suggestions.length && draftsRef.current.length < 12) {
      const suggestion = suggestions[draftsRef.current.length]!;
      try {
        const created = await addWallMutation.mutateAsync({
          projectId,
          kind: suggestion.kind,
          label: suggestion.label,
        });
        const draft = wallToDraft({
          ...created,
          kind: suggestion.kind,
          label: suggestion.label,
          lengthIn: created.lengthIn ?? null,
          tapeConfirmed: created.tapeConfirmed ?? false,
        });
        const withNew = [...draftsRef.current, draft];
        draftsRef.current = withNew;
        setDrafts(withNew);
      } catch {
        break;
      }
    }
    const inferred = inferFlipWallJoints(shape, draftsRef.current, visionHints);
    setWallJoints(inferred);
    setJointsCustomized(false);
    persistShapeState(shape, inferred, false);
    await saveKitchenShape();
  }

  function updateWallJoints(next: FlipWallJoint[]) {
    setWallJoints(next);
    setJointsCustomized(true);
    persistShapeState(pickedShape, next, true);
  }

  async function addWall() {
    const full = flipPerimeterWalls(shapeDrafts).length >= flipShapeWallLimit(pickedShape);
    if (full) toast.message(`${FLIP_KITCHEN_SHAPE_LABELS[resolvedShape]} already has all its walls, so this one was added as an island. For another wall, change the kitchen shape.`);
    const nextType = full ? { kind: "island" as const, label: "Island" } : nextUnusedFlipWallType(draftsRef.current);
    const payload = flipWallPersistPayload(nextType.kind, nextType.label);
    const fallback = flipWallPersistFallback(nextType.kind, nextType.label);
    try {
      let wall: {
        id: number;
        label: string;
        kind: FlipWallKind | string;
        lengthIn?: number | null;
        tapeConfirmed?: boolean;
      };
      try {
        wall = await addWallMutation.mutateAsync({
          projectId,
          kind: payload.kind,
          label: payload.label,
        });
      } catch (addError) {
        if (!fallback || !isUnsupportedWallKindError(addError)) throw addError;
        wall = await addWallMutation.mutateAsync({
          projectId,
          kind: fallback.kind,
          label: fallback.label,
        });
      }
      const draft = wallToDraft({
        ...wall,
        kind: nextType.kind,
        label: payload.label,
        lengthIn: wall.lengthIn ?? null,
        tapeConfirmed: wall.tapeConfirmed ?? false,
      });
      setDrafts((current) => {
        const next = [...current, draft];
        draftsRef.current = next;
        return next;
      });
      setError(null);
      void refreshProject();
    } catch (addError) {
      toast.error(addError instanceof Error ? addError.message : "The wall could not be added.");
    }
  }

  async function deleteWall(wall: FlipWallDraft) {
    if (drafts.length <= 1) {
      toast.error("Keep at least one wall.");
      return;
    }
    if (!window.confirm(`Delete ${wall.label || "this wall"} and its photo?`)) return;
    try {
      await deleteWallMutation.mutateAsync({ projectId, wallId: wall.id });
      setDrafts((current) => current.filter((item) => item.id !== wall.id));
      setError(null);
      void refreshProject();
    } catch (deleteError) {
      toast.error(deleteError instanceof Error ? deleteError.message : "The wall could not be deleted.");
    }
  }

  function markWallDetecting(wallId: number, detecting: boolean) {
    setDetectingWallIds((current) => {
      const next = new Set(current);
      if (detecting) next.add(wallId);
      else next.delete(wallId);
      return next;
    });
  }

  function wallLabelFor(wallId: number): string {
    return draftsRef.current.find((wall) => wall.id === wallId)?.label.trim() || "This wall";
  }

  function mergeDetectedLengths(result: FlipProjectView | undefined) {
    if (!result?.walls) return;
    setDrafts((current) => {
      let changed = false;
      const next = current.map((draft) => {
        const server = result.walls.find((wall) => wall.id === draft.id);
        // The photo showed which side the L turns to, so take that side.
        if (server && pickedShapeRef.current === "l" && (server.kind !== draft.kind || server.label !== draft.label)) {
          changed = true;
          draft = { ...draft, kind: wallToDraft(server).kind, label: server.label };
        }
        if (draft.lengthText.trim()) return draft;
        if (server?.lengthIn == null || server.lengthIn <= 0) return draft;
        changed = true;
        return { ...draft, lengthText: formatInches(server.lengthIn) };
      });
      return changed ? next : current;
    });
  }

  async function runDetectWall(wallId: number): Promise<FlipProjectView> {
    const detectInput = detectWallInputWithAda(
      { projectId, wallId, ...shapeDetectInput() },
      intakeRef.current,
    );
    try {
      return (await detectWallMutation.mutateAsync(
        detectInput as unknown as { projectId: number; wallId: number },
      )) as unknown as FlipProjectView;
    } catch (detectError) {
      // Phase 2 detectWall still accepts only projectId + wallId. Retry
      // without the Phase 3 fields so detection keeps working until the
      // backend ADA calibration input is deployed.
      const message = detectError instanceof Error ? detectError.message : "";
      if (!/unrecognized|invalid|isAda|roomType/i.test(message)) throw detectError;
      return (await detectWallMutation.mutateAsync({
        projectId,
        wallId,
      })) as unknown as FlipProjectView;
    }
  }

  async function autoDetectWall(wallId: number, uploadGeneration: number) {
    if (autoDetectStartedRef.current.get(wallId) === uploadGeneration) return;
    if (autoDetectInFlightRef.current.has(wallId)) {
      pendingAutoDetectRef.current.set(wallId, uploadGeneration);
      return;
    }
    autoDetectStartedRef.current.set(wallId, uploadGeneration);
    autoDetectInFlightRef.current.add(wallId);
    markWallDetecting(wallId, true);
    setDetectWarnings((current) => {
      if (!(wallId in current)) return current;
      const next = { ...current };
      delete next[wallId];
      return next;
    });
    try {
      const result = await runDetectWall(wallId);
      mergeDetectedLengths(result);
      rememberDetectionVision(wallId, result);
      await refreshProject();
    } catch (detectError) {
      const detail = flipDetectionFailureMessage(detectError);
      const warning = `${wallLabelFor(wallId)}: automatic detection failed. ${detail} Use Detect on the Layout step to try again.`;
      setDetectWarnings((current) => ({ ...current, [wallId]: warning }));
      toast.warning(warning);
      await refreshProject().catch(() => undefined);
    } finally {
      autoDetectInFlightRef.current.delete(wallId);
      const pendingGeneration = pendingAutoDetectRef.current.get(wallId);
      if (pendingGeneration != null && pendingGeneration !== uploadGeneration) {
        pendingAutoDetectRef.current.delete(wallId);
        void autoDetectWall(wallId, pendingGeneration);
      } else {
        pendingAutoDetectRef.current.delete(wallId);
        markWallDetecting(wallId, false);
      }
    }
  }

  async function uploadPhoto(wallId: number, prepared: PreparedFlipPhoto) {
    const uploadGeneration = (uploadGenerationRef.current.get(wallId) ?? 0) + 1;
    uploadGenerationRef.current.set(wallId, uploadGeneration);
    await uploadPhotoMutation.mutateAsync({
      projectId,
      wallId,
      mimeType: prepared.mimeType,
      fileBase64: prepared.fileBase64,
    });
    await refreshProject();
    // Stay on Capture while the customer is still uploading other walls.
    // Detection runs in the background for this wall only.
    void autoDetectWall(wallId, uploadGeneration);
  }

  async function deletePhoto(photoId: number) {
    await deletePhotoMutation.mutateAsync({ photoId });
    await refreshProject();
  }

  async function openDesigner() {
    if (!canOpen) {
      const message = wallsWithPhotos.length === 0
        ? "Add a photo to at least one wall before opening the designer."
        : "Run 3. Layout to auto-estimate wall lengths from your photos, or type a measurement.";
      setError(message);
      toast.error(message);
      return;
    }
    setOpening(true);
    try {
      if (!(await saveDrafts())) return;
      const result = await openDesignerMutation.mutateAsync({ projectId });
      if (result.isTest && viewer?.email) {
        // A test design must not create a live designer lead. The one-shot
        // handoff opens the existing Designer past the email form; the server
        // also skips CRM linking for a test design save.
        handOffDesignerContact({ email: viewer.email, name: viewer.name ?? undefined });
      }
      const detectedWalls = (projectData?.walls ?? []).filter(
        (wall) => wall.detection?.status === "complete" && wall.detection.items.length > 0,
      );
      if (detectedWalls.length > 0) {
        // Same session handoff Step 3 writes, so the detected cabinets load on
        // the first open; ?load keeps this design on refresh.
        const roomSize = flipDesignerRoomSize(projectData?.walls ?? []);
        writeFlipDesignerHandoff(
          buildFlipDesignerHandoffPayload({
            projectId,
            isAda: intake.isAda,
            mode: intake.projectGoal === "new_kitchen" ? "new_construction" : "reface",
            roomType: intake.roomType,
            widthIn: roomSize.width,
            depthIn: roomSize.depth,
            ceilingHeightIn: projectData?.project.ceilingHeightIn ?? null,
            walls: (projectData?.walls ?? []).map((wall) => ({
              id: wall.id,
              label: wall.label,
              kind: wall.kind,
              lengthIn: wall.lengthIn,
              items: wall.detection?.status === "complete" ? wall.detection.items : [],
            })),
          }),
        );
      }
      setLocation(`/design?load=${result.designId}${result.isTest ? "&flipTest=1" : ""}`);
    } catch (openError) {
      toast.error(openError instanceof Error ? openError.message : "The designer could not be opened.");
    } finally {
      setOpening(false);
    }
  }

  if (projectQuery.isLoading && !projectData) return <LoadingPanel />;
  if (projectQuery.error || !projectData) {
    return (
      <Card className="mt-8">
        <CardContent className="space-y-4 p-6">
          <p className="font-semibold">This Flip My Kitchen project could not be opened.</p>
          <p className="text-sm text-muted-foreground">
            {projectQuery.error?.message ?? "It may not exist, or it may belong to another account."}
          </p>
          <Button asChild variant="outline">
            <Link href="/flip-my-kitchen">Back to your kitchens</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const showTestBanner = accessTestLabel || projectData.project.isTest;
  const status = projectData.project.status;

  return (
    <div className="mt-6 space-y-4">
      {projectData.project.isTest && !accessTestLabel && <FlipTestBanner className="rounded-lg border" />}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link href="/flip-my-kitchen">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              All flips
            </Link>
          </Button>
          <Badge variant="outline">{statusLabel(status)}</Badge>
          {showTestBanner && <Badge variant="outline" className="border-amber-400 text-amber-800">TEST</Badge>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={stage === "capture" ? "default" : "outline"}
            onClick={() => setStage("capture")}
            disabled={layoutBusy || layoutDirty}
            title={
              layoutDirty
                ? "Save or discard the layout changes before leaving step 3."
                : undefined
            }
          >
            1. Photos &amp; measurements
          </Button>
          <Button
            type="button"
            size="sm"
            variant={stage === "check" ? "default" : "outline"}
            onClick={goToCheck}
            disabled={saveMutation.isPending || layoutBusy || layoutDirty}
            title={
              layoutDirty
                ? "Save or discard the layout changes before leaving step 3."
                : undefined
            }
          >
            2. Check
          </Button>
          <Button
            type="button"
            size="sm"
            variant={stage === "layout" ? "default" : "outline"}
            onClick={goToLayout}
            disabled={
              saveMutation.isPending ||
              layoutBusy ||
              layoutDirty ||
              stage === "layout"
            }
            title={
              layoutDirty
                ? "Save or discard the layout changes before leaving step 3."
                : undefined
            }
            data-testid="flip-stage-layout"
          >
            3. Layout
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="grid gap-4 p-4 md:grid-cols-2">
          <label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Kitchen name
            <Input value={name} onChange={(event) => setName(event.target.value)} className="mt-1" maxLength={160} />
          </label>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Ceiling height (optional, inches)
            <Input
              value={ceilingText}
              onChange={(event) => setCeilingText(event.target.value)}
              className="mt-1"
              placeholder="e.g. 96"
            />
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 p-4">
          <FlipKitchenShapePicker
            value={pickedShape}
            inferred={inferredShape}
            onChange={(shape) => {
              void applyKitchenShape(shape);
            }}
          />
          {pickedShape && flipShapeWallLimit(pickedShape) < 4 && (
            <FlipShapeWallLengths
              walls={flipPerimeterWalls(shapeDrafts)}
              onPatch={patchWall}
              onCommit={() => void saveWallLengths()}
            />
          )}
          <FlipProjectMaterialSettings
            intake={intake}
            onChange={(next) => {
              onIntakeChange(next);
              void persistRefaceMaterial(next.refaceMaterialId);
            }}
          />
        </CardContent>
      </Card>

      <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs leading-5 text-sky-950">
        <Lock className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Your photos are private. We remove location data before saving and only you can open them. You can delete any photo at any time.
          AI layout detection sends the photo to our AI provider only to read that wall&apos;s layout.
          Do not include a payment card number or personal documents in a photo.
        </span>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {stage === "capture" ? (
        <div>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl font-bold">1. Photograph and measure each wall</h2>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
                Photograph each wall. Wide or corner photos are fine. Measure the same wall with a tape measure and type the inches.
                Check the box only after you have measured it.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={addWall} disabled={drafts.length >= 12 || addWallMutation.isPending}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add wall / elevation
            </Button>
          </div>
          {skippedWallsNote && (
            <p className="mt-4 rounded-md border bg-muted/40 p-2 text-xs leading-5 text-muted-foreground" data-testid="flip-skipped-walls-note">
              {skippedWallsNote}
            </p>
          )}
          <div className="mt-4">
            <FlipWallConnections
              shape={resolvedShape}
              walls={shapeDrafts}
              joints={resolvedJoints}
              onChange={updateWallJoints}
            />
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {shapeDrafts.map((wall) => {
              const photo = photoByWall.get(wall.id);
              return (
                <FlipWallCard
                  key={wall.id}
                  wall={wall}
                  photo={photo}
                  detection={serverWallById.get(wall.id)?.detection ?? null}
                  clientAngleShot={Boolean(clientAngleByWall[wall.id])}
                  onClientAngleShot={(angled) => setWallClientAngleShot(wall.id, angled)}
                  detecting={detectingWallIds.has(wall.id)}
                  detectWarning={detectWarnings[wall.id] ?? null}
                  onPatch={(patch) => {
                    patchWall(wall.id, patch);
                    if (patch.kind !== undefined) {
                      void persistWallIdentity(wall.id, patch);
                    }
                  }}
                  onCommitIdentity={() => {
                    void persistWallIdentity(wall.id);
                  }}
                  onUpload={(prepared) => uploadPhoto(wall.id, prepared)}
                  onDeletePhoto={photo ? () => deletePhoto(photo.id) : undefined}
                  onDeleteWall={() => deleteWall(wall)}
                  canDeleteWall={drafts.length > 1}
                />
              );
            })}
          </div>
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={saveDrafts} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : null}
              Save draft
            </Button>
            <Button type="button" onClick={goToCheck} disabled={saveMutation.isPending}>
              Check measurements
              <ChevronRight className="ml-1.5 h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : stage === "check" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(310px,0.65fr)]">
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-serif text-2xl font-bold">2. Check every measurement</h2>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
                  Compare each number with its photo. Unconfirmed walls are shown first. You can change any number or add or delete a wall.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addWall} disabled={drafts.length >= 12 || addWallMutation.isPending}>
                <Plus className="mr-1.5 h-4 w-4" />
                Add wall / elevation
              </Button>
            </div>
            {mismatchWarnings.length > 0 && (
              <div className="mt-4 space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                {mismatchWarnings.map((warning) => (
                  <p key={warning}>{warning}</p>
                ))}
              </div>
            )}
            <div className="mt-4">
              <FlipWallConnections
                shape={resolvedShape}
                walls={shapeDrafts}
                joints={resolvedJoints}
                onChange={updateWallJoints}
              />
            </div>
            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              {checkDrafts.map((wall) => {
                const photo = photoByWall.get(wall.id);
                const attention = needsAttention(wall);
                return (
                  <FlipWallCard
                    key={wall.id}
                    wall={wall}
                    photo={photo}
                    detection={serverWallById.get(wall.id)?.detection ?? null}
                    clientAngleShot={Boolean(clientAngleByWall[wall.id])}
                    onClientAngleShot={(angled) => setWallClientAngleShot(wall.id, angled)}
                    detecting={detectingWallIds.has(wall.id)}
                    detectWarning={detectWarnings[wall.id] ?? null}
                    onPatch={(patch) => {
                      patchWall(wall.id, patch);
                      if (patch.kind !== undefined) {
                        void persistWallIdentity(wall.id, patch);
                      }
                    }}
                    onCommitIdentity={() => {
                      void persistWallIdentity(wall.id);
                    }}
                    onUpload={(prepared) => uploadPhoto(wall.id, prepared)}
                    onDeletePhoto={photo ? () => deletePhoto(photo.id) : undefined}
                    onDeleteWall={() => deleteWall(wall)}
                    canDeleteWall={drafts.length > 1}
                    attention={attention}
                    showMeasurementOverlay
                  />
                );
              })}
            </div>
          </div>

          <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-xl">Room outline</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <FlipRoomSketch
                  widthIn={sketchWidth}
                  depthIn={sketchDepth}
                  depthIsDefault={!(depth != null && depth > 0)}
                />
                {sketchDepth != null && !(depth != null && depth > 0) && (
                  <p className="text-xs font-medium leading-5 text-amber-700">
                    No side wall was measured, so the room uses a starting depth of {sketchDepth}&quot;. You can change
                    it in the designer.
                  </p>
                )}
                <p className="text-xs leading-5 text-muted-foreground">
                  This test build opens a clean room using the back-wall width and side-wall depth.
                  Step 3 reads the photos into a layout you can correct; catalog cabinets and pricing come in the next phase.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-serif text-xl">Before you open the designer</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {wallsWithPhotos.length === 0 && (
                  <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs leading-5 text-amber-950">
                    Add a photo to at least one wall.
                  </p>
                )}
                {skippedWallsNote && (
                  <p className="rounded-md border bg-muted/40 p-2 text-xs leading-5 text-muted-foreground" data-testid="flip-skipped-walls-note">
                    {skippedWallsNote}
                  </p>
                )}
                {wallsWithPhotos.length > 0 && photographedWallsMissingLength.length > 0 && (
                  <p className="rounded-md border border-sky-200 bg-sky-50 p-2 text-xs leading-5 text-sky-950" data-testid="flip-missing-length-note">
                    Run 3. Layout to auto-estimate wall lengths from your photos, or type a measurement.
                    {" "}Still missing a length: {photographedWallsMissingLength.map((wall) => flipWallRoleBadge(wall.kind, wall.label) || wall.label || "Wall").join(", ")}.
                  </p>
                )}
                {canOpen ? (
                  <p className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-2 text-xs leading-5 text-emerald-900">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    Every wall with a photo has a length. Tape confirmation is optional.
                  </p>
                ) : (
                  <p className="text-xs leading-5 text-muted-foreground">
                    Walls without photos are skipped automatically.
                  </p>
                )}
                {projectData.project.designId != null && (
                  <p className="text-xs leading-5 text-muted-foreground">
                    This kitchen already has a designer layout. Opening it again uses that saved layout.
                  </p>
                )}
                <p className="text-xs leading-5 text-muted-foreground">
                  Next, use <strong>3. Layout</strong> to detect cabinets, doors, drawer fronts,
                  appliances, sink and openings from the photos. The designer button below opens
                  the room shell; when a detected wall matches the room side, its detected windows
                  and door openings are copied into that room too. Detected cabinets stay in Flip
                  My Kitchen for the New Cabinets phase.
                </p>
                <div className="flex flex-col gap-2">
                  {wallsWithPhotos.length > 0 && (
                    <Button
                      type="button"
                      size="lg"
                      onClick={goToLayout}
                      disabled={saveMutation.isPending}
                      data-testid="flip-continue-layout"
                    >
                      Continue to 3. Layout
                      <ChevronRight className="ml-1.5 h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="lg"
                    variant={wallsWithPhotos.length > 0 ? "outline" : "default"}
                    onClick={openDesigner}
                    disabled={!canOpen || opening || saveMutation.isPending}
                    data-testid="flip-open-designer"
                  >
                    {opening ? <Spinner className="mr-2 h-4 w-4" /> : <Camera className="mr-2 h-4 w-4" />}
                    Open in designer
                    <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                  <Button type="button" variant="outline" onClick={saveDrafts} disabled={saveMutation.isPending}>
                    {saveMutation.isPending ? <Spinner className="mr-2 h-4 w-4" /> : null}
                    Save changes
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setStage("capture")}>
                    Back to photos
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <FlipLayoutStage
          projectId={projectId}
          projectData={projectData}
          intake={intake}
          onIntakeChange={(next) => {
            onIntakeChange(next);
            if (next.refaceMaterialId !== intake.refaceMaterialId) {
              void persistRefaceMaterial(next.refaceMaterialId);
            }
          }}
          viewer={viewer}
          clientAngleByWall={clientAngleByWall}
          kitchenShape={resolvedShape}
          pickedShape={pickedShape}
          shapeDetectInput={shapeDetectInput()}
          wallJoints={resolvedJoints}
          onWallJointsChange={updateWallJoints}
          onRefresh={refreshProject}
          onBusyChange={setLayoutBusy}
          onDirtyChange={setLayoutDirty}
          onDetectionResult={(result, wallId) => {
            rememberDetectionVision(wallId, result);
          }}
        />
      )}
    </div>
  );
}

export default function FlipMyKitchen() {
  const search = useSearch();
  const setLocation = useLocation()[1];
  const accessQuery = trpc.flipMyKitchen.access.useQuery(undefined, {
    refetchOnWindowFocus: true,
    staleTime: 0,
    retry: false,
  });
  const { user, loading: authLoading } = useAuth();
  const access = accessQuery.data;
  const [intake, setIntake] = useState<FlipPhase3Intake>(() => readFlipPhase3Intake());

  function updateIntake(next: FlipPhase3Intake) {
    setIntake(next);
    writeFlipPhase3Intake(next);
  }

  useEffect(() => {
    if (!access || access.canUseFeature) return;
    if (access.featureState === "off" || access.featureState === "test") {
      setLocation("/");
    }
  }, [access, setLocation]);

  const projectId = useMemo(() => {
    const raw = new URLSearchParams(search).get("project");
    const value = raw ? Number(raw) : NaN;
    return Number.isInteger(value) && value > 0 ? value : null;
  }, [search]);

  if (accessQuery.isLoading || authLoading) return <LoadingPanel />;
  if (accessQuery.error || !access) return <UnavailablePanel />;
  if (!access.canUseFeature) return <LoadingPanel />;

  if (!user) {
    return (
      <div className="container max-w-2xl py-20 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#b88a3d]">Flip My Kitchen</p>
        <h1 className="mt-2 font-serif text-3xl font-bold">Sign in to start your kitchen</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Sign in so your photos and measurements stay private to your account.
        </p>
        <Button asChild className="mt-6" size="lg">
          <a href={getLoginUrl()}>Sign in</a>
        </Button>
      </div>
    );
  }

  return (
    <div>
      {access.testLabel && <FlipTestBanner />}
      <div className="container max-w-6xl py-8">
        <FlipHeader />
        <FlipPhase3IntakeCard intake={intake} onChange={updateIntake} />
        {projectId ? (
          <FlipProjectEditor
            projectId={projectId}
            accessTestLabel={access.testLabel}
            viewer={user}
            intake={intake}
            onIntakeChange={updateIntake}
          />
        ) : (
          <FlipProjectPicker
            intake={intake}
            onCreated={(id) => setLocation(`/flip-my-kitchen?project=${id}`)}
          />
        )}
      </div>
    </div>
  );
}
