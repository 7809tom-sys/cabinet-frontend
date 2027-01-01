import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  FLIP_ITEM_KIND_LABELS,
  FLIP_ITEM_KINDS,
  flipItemMinConfidence,
  sortFlipLayoutItems,
  summarizeFlipWallRun,
  type FlipFrontKind,
  type FlipItemKind,
} from "@shared/flipLayout";
import { flipRoomDimensionWalls, flipWallRoleBadge, formatInches, normalizeFlipWallKind, parseInchInput } from "@shared/flipMyKitchen";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { trpc } from "@/lib/trpc";
import { FlipConfidenceBadge } from "./FlipConfidenceBadge";
import { FlipDetectionPhoto } from "./FlipDetectionPhoto";
import {
  flipLayoutItemDraftFromDetected,
  flipLayoutPreviewItems,
  newFlipLayoutFront,
  newFlipLayoutItem,
  serializeFlipLayoutItems,
  type FlipLayoutItemDraft,
} from "./flipLayoutDraft";
import { FlipLayoutItemCard } from "./FlipLayoutItemCard";
import type { FlipProjectView, FlipServerWall } from "./flipProjectTypes";
import { FlipWallConnections } from "./FlipWallConnections";
import type { FlipKitchenShape, FlipWallJoint } from "@shared/flipKitchenShape";
import { FlipWallElevation } from "./FlipWallElevation";
import { FlipPhase3ComparePanel } from "./FlipPhase3ComparePanel";
import { FlipDesignSuggestionsCard } from "./FlipDesignSuggestionsCard";
import {
  applyFlipDesignSuggestion,
  readFlipDesignSuggestions,
  resolveFlipDesignSuggestions,
  type FlipDesignSuggestion,
} from "@/lib/flipDesignSuggestions";
import { useLocation } from "wouter";
import { handOffDesignerContact } from "@/lib/designerReloadHandoff";
import {
  buildFlipDesignerHandoffPayload,
  buildFlipPhase3Comparison,
  detectWallInputWithAda,
  flipDesignerHref,
  flipLayoutItemsFromDrafts,
  readFlipBackendQuoteFields,
  readFlipPhase3PricingConfig,
  writeFlipDesignerHandoff,
  type FlipDesignerMode,
  type FlipPhase3Intake,
} from "@/lib/flipPhase3Quote";
import { flipDetectionFailureMessage } from "@/lib/flipAngleShot";

type DetectionProgress = {
  index: number;
  total: number;
  label: string;
};

type SavingState =
  | { kind: "one"; wallId: number }
  | { kind: "all" }
  | null;

const LOW_CONFIDENCE = 0.65;

// Appliance widths are a useful coarse scale check. A 24-inch base cabinet at
// a wrong wall scale can look like almost any small width, but a range,
// refrigerator or dishwasher that comes out half-size is a strong signal that
// the typed wall length is wrong. These warnings never resize anything.
const TYPICAL_WIDTH_RANGES: Partial<Record<FlipItemKind, { min: number; max: number }>> = {
  range: { min: 20, max: 60 },
  refrigerator: { min: 23, max: 48 },
  dishwasher: { min: 18, max: 24 },
  hood: { min: 24, max: 60 },
  microwave: { min: 18, max: 36 },
  sink: { min: 12, max: 48 },
};

/** A wall can be detected as soon as it has a wall photo. Tape confirmation is optional and can come later. */
function wallHasPhoto(wall: FlipServerWall): boolean {
  return wall.photos.some((photo) => photo.kind === "wall");
}

function parseDraftNumber(text: string): number | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  return parseInchInput(trimmed);
}

function attentionCounts(items: readonly FlipLayoutItemDraft[]): {
  needsInput: number;
  review: number;
  lowConfidence: number;
} {
  let needsInput = 0;
  let review = 0;
  let lowConfidence = 0;
  for (const item of items) {
    if (item.needsInput || item.fronts.some((front) => front.needsInput)) needsInput += 1;
    else if ((item.reviewReasons ?? []).length > 0) review += 1;
    else if (flipItemMinConfidence(item) < LOW_CONFIDENCE) lowConfidence += 1;
  }
  return { needsInput, review, lowConfidence };
}

/**
 * Handoff items come from the editable drafts, which do not carry the original
 * AI position. Copy aiLeftIn/aiWidthIn back from the saved detection (matched by
 * item id) so a stale clamped edge doorway can still be recognized downstream.
 */
function handoffItemsForWall(wall: FlipServerWall, drafts: readonly FlipLayoutItemDraft[]) {
  const detectedById = new Map((wall.detection?.items ?? []).map((item) => [item.id, item]));
  return flipLayoutItemsFromDrafts(drafts).map((item, index) => {
    const id = drafts[index]?.id;
    const detected = id != null ? detectedById.get(id) : undefined;
    if (!detected) return item;
    return { ...item, aiLeftIn: detected.aiLeftIn ?? null, aiWidthIn: detected.aiWidthIn ?? null };
  });
}

export function FlipLayoutStage({
  projectId,
  projectData,
  intake,
  onIntakeChange,
  viewer,
  clientAngleByWall,
  kitchenShape,
  wallJoints,
  onWallJointsChange,
  onRefresh,
  onBusyChange,
  onDirtyChange,
  onDetectionResult,
}: {
  projectId: number;
  projectData: FlipProjectView;
  intake: FlipPhase3Intake;
  onIntakeChange?: (next: FlipPhase3Intake) => void;
  viewer?: {
    email?: string | null;
    name?: string | null;
    role?: string | null;
    pricingTier?: string | null;
  } | null;
  clientAngleByWall?: Record<number, boolean>;
  kitchenShape?: FlipKitchenShape;
  wallJoints?: FlipWallJoint[];
  onWallJointsChange?: (joints: FlipWallJoint[]) => void;
  onRefresh: () => Promise<void>;
  onBusyChange?: (busy: boolean) => void;
  onDirtyChange?: (dirty: boolean) => void;
  onDetectionResult?: (result: FlipProjectView, wallId: number) => void;
}) {
  const setLocation = useLocation()[1];
  const detectWallMutation = trpc.flipMyKitchen.projects.detectWall.useMutation();
  const saveDetectionMutation = trpc.flipMyKitchen.projects.saveDetection.useMutation();
  const openDesignerMutation = trpc.flipMyKitchen.projects.openDesigner.useMutation();
  const [selectedWallId, setSelectedWallId] = useState<number | null>(
    projectData.walls[0]?.id ?? null,
  );
  const [itemsByWall, setItemsByWall] = useState<Record<number, FlipLayoutItemDraft[]>>({});
  const [dirtyWalls, setDirtyWalls] = useState<Set<number>>(new Set());
  const [detecting, setDetecting] = useState(false);
  const [detectProgress, setDetectProgress] = useState<DetectionProgress | null>(null);
  const [saving, setSaving] = useState<SavingState>(null);
  const [error, setError] = useState<string | null>(null);
  const [newItemKind, setNewItemKind] = useState<FlipItemKind>("base_cabinet");
  const [openingDesigner, setOpeningDesigner] = useState(false);
  const [dismissedSuggestionIds, setDismissedSuggestionIds] = useState<Set<string>>(new Set());
  const [detectSuggestionsByWall, setDetectSuggestionsByWall] = useState<
    Record<number, FlipDesignSuggestion[]>
  >({});
  const operationRef = useRef(false);

  const busy = detecting || saving != null;
  const walls = projectData.walls;
  // Only walls that actually have a photo take part in detection; empty walls never block it.
  const detectableWalls = walls.filter(wallHasPhoto);
  const missingDetectionWalls = detectableWalls.filter(
    (wall) => wall.detection?.status !== "complete",
  );

  function serverDraftItemsForWall(wallId: number): FlipLayoutItemDraft[] {
    const detection = projectData.walls.find((wall) => wall.id === wallId)?.detection;
    if (!detection || detection.status !== "complete") return [];
    return detection.items.map(flipLayoutItemDraftFromDetected);
  }

  function wallDraftItems(wall: FlipServerWall): FlipLayoutItemDraft[] {
    return itemsByWall[wall.id] ?? serverDraftItemsForWall(wall.id);
  }

  useEffect(() => {
    if (walls.length === 0) {
      setSelectedWallId(null);
      return;
    }
    if (selectedWallId == null || !walls.some((wall) => wall.id === selectedWallId)) {
      setSelectedWallId(walls[0]!.id);
    }
  }, [walls, selectedWallId]);

  useEffect(() => {
    setItemsByWall((current) => {
      let next: Record<number, FlipLayoutItemDraft[]> | null = null;
      for (const wall of projectData.walls) {
        const detection = wall.detection;
        if (detection?.status === "complete") {
          if (current[wall.id] === undefined) {
            next ??= { ...current };
            next[wall.id] = detection.items.map(flipLayoutItemDraftFromDetected);
          }
        } else if (current[wall.id] !== undefined) {
          next ??= { ...current };
          delete next[wall.id];
        }
      }
      return next ?? current;
    });
  }, [projectData.walls]);

  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  useEffect(() => {
    onDirtyChange?.(dirtyWalls.size > 0);
  }, [dirtyWalls, onDirtyChange]);

  useEffect(
    () => () => {
      onBusyChange?.(false);
      onDirtyChange?.(false);
    },
    [onBusyChange, onDirtyChange],
  );

  function updateWallItems(
    wallId: number,
    updater: (items: FlipLayoutItemDraft[]) => FlipLayoutItemDraft[],
  ) {
    setItemsByWall((current) => {
      const base = current[wallId] ?? serverDraftItemsForWall(wallId);
      return { ...current, [wallId]: updater(base) };
    });
    setDirtyWalls((current) => {
      if (current.has(wallId)) return current;
      const next = new Set(current);
      next.add(wallId);
      return next;
    });
  }

  function patchItem(wallId: number, itemKey: string, patch: Partial<FlipLayoutItemDraft>) {
    updateWallItems(wallId, (items) =>
      items.map((item) => (item.key === itemKey ? { ...item, ...patch } : item)),
    );
  }

  function deleteItem(wallId: number, itemKey: string) {
    updateWallItems(wallId, (items) => items.filter((item) => item.key !== itemKey));
  }

  function addItem(wallId: number) {
    const item = newFlipLayoutItem(newItemKind);
    updateWallItems(wallId, (items) => [...items, item]);
  }

  function addFront(wallId: number, itemKey: string, kind: FlipFrontKind) {
    updateWallItems(wallId, (items) =>
      items.map((item) =>
        item.key === itemKey
          ? { ...item, fronts: [...item.fronts, newFlipLayoutFront(kind, item)] }
          : item,
      ),
    );
  }

  function patchFront(
    wallId: number,
    itemKey: string,
    frontUid: string,
    patch: Partial<FlipLayoutItemDraft["fronts"][number]>,
  ) {
    updateWallItems(wallId, (items) =>
      items.map((item) =>
        item.key === itemKey
          ? {
              ...item,
              fronts: item.fronts.map((front) =>
                front.uid === frontUid ? { ...front, ...patch } : front,
              ),
            }
          : item,
      ),
    );
  }

  function deleteFront(wallId: number, itemKey: string, frontUid: string) {
    updateWallItems(wallId, (items) =>
      items.map((item) =>
        item.key === itemKey
          ? { ...item, fronts: item.fronts.filter((front) => front.uid !== frontUid) }
          : item,
      ),
    );
  }

  function discardWall(wallId: number) {
    const detection = walls.find((wall) => wall.id === wallId)?.detection;
    setItemsByWall((current) => {
      if (!detection || detection.status !== "complete") {
        const next = { ...current };
        delete next[wallId];
        return next;
      }
      return {
        ...current,
        [wallId]: detection.items.map(flipLayoutItemDraftFromDetected),
      };
    });
    setDirtyWalls((current) => {
      if (!current.has(wallId)) return current;
      const next = new Set(current);
      next.delete(wallId);
      return next;
    });
  }

  function discardAll() {
    if (dirtyWalls.size === 0) return;
    if (!window.confirm("Discard every unsaved layout correction?")) return;
    setItemsByWall((current) => {
      const next = { ...current };
      for (const wall of walls) {
        if (wall.detection?.status === "complete") {
          next[wall.id] = wall.detection.items.map(flipLayoutItemDraftFromDetected);
        } else {
          delete next[wall.id];
        }
      }
      return next;
    });
    setDirtyWalls(new Set());
    setError(null);
  }

  async function persistWall(wallId: number): Promise<boolean> {
    const items = itemsByWall[wallId] ?? serverDraftItemsForWall(wallId);
    let payload;
    try {
      payload = serializeFlipLayoutItems(items);
    } catch (serializeError) {
      const message =
        serializeError instanceof Error
          ? serializeError.message
          : "One of the numbers is not a valid inch measurement.";
      setError(message);
      toast.error(message);
      return false;
    }
    try {
      const result = (await saveDetectionMutation.mutateAsync({
        projectId,
        wallId,
        items: payload,
      })) as unknown as FlipProjectView;
      const detection = result.walls.find((wall) => wall.id === wallId)?.detection;
      if (detection?.status === "complete") {
        setItemsByWall((current) => ({
          ...current,
          [wallId]: detection.items.map(flipLayoutItemDraftFromDetected),
        }));
      }
      setDirtyWalls((current) => {
        if (!current.has(wallId)) return current;
        const next = new Set(current);
        next.delete(wallId);
        return next;
      });
      await onRefresh();
      return true;
    } catch (saveError) {
      const message =
        saveError instanceof Error
          ? saveError.message
          : "The layout corrections could not be saved.";
      setError(message);
      toast.error(message);
      return false;
    }
  }

  async function saveSelectedWall() {
    if (
      !selectedWall ||
      busy ||
      operationRef.current ||
      !dirtyWalls.has(selectedWall.id) ||
      selectedHasValidationError
    ) {
      return;
    }
    operationRef.current = true;
    setError(null);
    setSaving({ kind: "one", wallId: selectedWall.id });
    try {
      const saved = await persistWall(selectedWall.id);
      if (saved) toast.success(`${selectedWall.label} layout saved.`);
    } finally {
      setSaving(null);
      operationRef.current = false;
    }
  }

  async function saveAllDirtyWalls() {
    if (busy || operationRef.current || dirtyWalls.size === 0 || dirtyHasValidationError) return;
    operationRef.current = true;
    setError(null);
    setSaving({ kind: "all" });
    const ids = Array.from(dirtyWalls);
    let savedCount = 0;
    try {
      for (const wallId of ids) {
        const saved = await persistWall(wallId);
        if (!saved) break;
        savedCount += 1;
      }
    } finally {
      setSaving(null);
      operationRef.current = false;
    }
    if (savedCount > 0) {
      toast.success(
        savedCount === ids.length
          ? "All layout corrections saved."
          : `${savedCount} wall layout(s) saved.`,
      );
    }
  }

  async function runDetection(targets: FlipServerWall[], options?: { redetect?: boolean }) {
    if (targets.length === 0 || detecting || operationRef.current) return;
    operationRef.current = true;
    setError(null);
    setDetecting(true);
    const failures: string[] = [];
    try {
      for (let index = 0; index < targets.length; index += 1) {
        const wall = targets[index]!;
        setDetectProgress({ index: index + 1, total: targets.length, label: wall.label });
        try {
          const detectInput = detectWallInputWithAda(
            {
              projectId,
              wallId: wall.id,
            },
            intake,
          );
          let result: FlipProjectView;
          try {
            result = (await detectWallMutation.mutateAsync(
              detectInput as unknown as { projectId: number; wallId: number },
            )) as unknown as FlipProjectView;
          } catch (detectError) {
            // Phase 2 detectWall still accepts only projectId + wallId. Retry
            // without the Phase 3 fields so detection keeps working until the
            // backend ADA calibration input is deployed.
            const message = detectError instanceof Error ? detectError.message : "";
            if (!/unrecognized|invalid|isAda|roomType/i.test(message)) throw detectError;
            result = (await detectWallMutation.mutateAsync({
              projectId,
              wallId: wall.id,
            })) as unknown as FlipProjectView;
          }
          const detection = result.walls.find((entry) => entry.id === wall.id)?.detection;
          const detectedSuggestions = readFlipDesignSuggestions(result, wall.id);
          if (detectedSuggestions.length > 0) {
            setDetectSuggestionsByWall((current) => ({
              ...current,
              [wall.id]: detectedSuggestions,
            }));
          }
          onDetectionResult?.(result, wall.id);
          if (detection?.status === "complete") {
            setItemsByWall((current) => ({
              ...current,
              [wall.id]: detection.items.map(flipLayoutItemDraftFromDetected),
            }));
            setDirtyWalls((current) => {
              if (!current.has(wall.id)) return current;
              const next = new Set(current);
              next.delete(wall.id);
              return next;
            });
          }
          await onRefresh();
        } catch (detectionError) {
          const message = flipDetectionFailureMessage(detectionError);
          failures.push(`${wall.label}: ${message}`);
          await onRefresh().catch(() => undefined);
        }
      }
    } finally {
      setDetecting(false);
      setDetectProgress(null);
      operationRef.current = false;
    }
    if (failures.length > 0) {
      const message = `${failures.length} wall(s) could not be detected. ${failures[0]}`;
      setError(message);
      toast.error(message);
    } else if (targets.length > 0) {
      toast.success(
        options?.redetect
          ? `${targets[0]!.label} detected again.`
          : "Layout detection finished. Review the lowest-confidence items first.",
      );
    }
  }

  function detectMissingWalls() {
    if (busy || missingDetectionWalls.length === 0) return;
    void runDetection(missingDetectionWalls);
  }

  function redetectWall(wall: FlipServerWall) {
    if (busy || !wallHasPhoto(wall)) return;
    if (wall.detection?.status === "complete") {
      const confirmed = window.confirm(
        `Detect ${wall.label} again? This replaces the current detected items and any unsaved corrections on this wall.`,
      );
      if (!confirmed) return;
    }
    void runDetection([wall], { redetect: true });
  }

  const selectedWall =
    walls.find((wall) => wall.id === selectedWallId) ?? walls[0] ?? null;
  const selectedWallHasPhoto = selectedWall != null && wallHasPhoto(selectedWall);
  const selectedDetection = selectedWall?.detection ?? null;
  const selectedItems = selectedWall ? wallDraftItems(selectedWall) : [];
  const selectedPreviewItems = useMemo(
    () => flipLayoutPreviewItems(selectedItems),
    [selectedItems],
  );
  const selectedDesignSuggestions = useMemo(() => {
    if (!selectedWall) return [];
    return resolveFlipDesignSuggestions({
      sources: [
        projectData,
        selectedWall,
        selectedDetection,
        detectSuggestionsByWall[selectedWall.id] ?? [],
      ],
      items: selectedPreviewItems,
      wallId: selectedWall.id,
    }).filter((suggestion) => !dismissedSuggestionIds.has(suggestion.id));
  }, [
    selectedWall,
    projectData,
    selectedDetection,
    detectSuggestionsByWall,
    selectedPreviewItems,
    dismissedSuggestionIds,
  ]);
  const sortedItems = useMemo(() => sortFlipLayoutItems(selectedItems), [selectedItems]);
  const selectedWallPhoto = selectedWall
    ? selectedWall.photos.find((photo) => photo.kind === "wall") ?? selectedWall.photos[0]
    : undefined;
  const projectCeiling = projectData.project.ceilingHeightIn;
  const selectedWallLength =
    selectedWall?.lengthIn ?? selectedDetection?.tapeLengthIn ?? null;
  const displayCeiling =
    projectCeiling ?? selectedDetection?.ceilingHeightIn ?? 96;
  const selectedDirty = selectedWall ? dirtyWalls.has(selectedWall.id) : false;
  const allLayoutItems = useMemo(
    () => walls.flatMap((wall) => flipLayoutItemsFromDrafts(wallDraftItems(wall))),
    [walls, itemsByWall, projectData],
  );
  const wallValidationErrors = useMemo(() => {
    const errors = new Map<number, string>();
    for (const wall of walls) {
      try {
        serializeFlipLayoutItems(wallDraftItems(wall));
      } catch (validationError) {
        errors.set(
          wall.id,
          validationError instanceof Error
            ? validationError.message
            : "One of the numbers is not a valid inch measurement.",
        );
      }
    }
    return errors;
  }, [walls, itemsByWall, projectData]);
  const selectedHasValidationError = selectedWall
    ? wallValidationErrors.has(selectedWall.id)
    : false;
  const dirtyHasValidationError = Array.from(dirtyWalls).some((wallId) =>
    wallValidationErrors.has(wallId),
  );
  const phase3Comparison = useMemo(
    () =>
      buildFlipPhase3Comparison(allLayoutItems, {
        isAda: intake.isAda,
        roomType: intake.roomType,
        backendQuote: readFlipBackendQuoteFields(projectData),
        pricingTier: viewer?.pricingTier,
        pricingConfig: readFlipPhase3PricingConfig(),
        refaceMaterialId: intake.refaceMaterialId,
        recomputeFromCost: true,
      }),
    [allLayoutItems, intake.isAda, intake.roomType, intake.refaceMaterialId, projectData, viewer?.pricingTier],
  );

  async function openEditableDesigner(mode: FlipDesignerMode) {
    const dimensionWalls = flipRoomDimensionWalls(walls);
    const payload = buildFlipDesignerHandoffPayload({
      projectId,
      isAda: intake.isAda,
      mode,
      roomType: intake.roomType,
      widthIn: dimensionWalls.widthWall?.lengthIn ?? null,
      depthIn: dimensionWalls.depthWall?.lengthIn ?? null,
      ceilingHeightIn: projectData.project.ceilingHeightIn,
      walls: walls.map((wall) => ({
        id: wall.id,
        label: wall.label,
        kind: wall.kind,
        lengthIn: wall.lengthIn,
        items: handoffItemsForWall(wall, wallDraftItems(wall)),
      })),
    });
    setOpeningDesigner(true);
    try {
      let flipTest = projectData.project.isTest;
      let designId: number | null = null;
      if (intake.roomType === "kitchen") {
        try {
          const opened = await openDesignerMutation.mutateAsync({ projectId });
          designId = typeof opened.designId === "number" && opened.designId > 0 ? opened.designId : null;
          flipTest = opened.isTest;
          if (opened.isTest && viewer?.email) {
            handOffDesignerContact({ email: viewer.email, name: viewer.name ?? undefined });
          }
        } catch {
          // Keep the client-side room handoff even if the saved-design route
          // is not ready (missing photos, bathroom vanity, or backend Phase 3).
        }
      }
      // Written right before navigating so the first open applies the Flip layout,
      // while ?load=<designId> lets a refresh reload this same saved design.
      writeFlipDesignerHandoff(payload);
      setLocation(flipDesignerHref(payload, { designId, flipTest }));
    } finally {
      setOpeningDesigner(false);
    }
  }

  const selectedCounts = attentionCounts(selectedItems);
  const run = useMemo(() => {
    if (selectedWallLength == null || selectedWallLength <= 0) return null;
    return summarizeFlipWallRun(
      selectedItems.map((item) => ({
        kind: item.kind,
        widthIn: parseDraftNumber(item.widthText),
        needsInput: item.needsInput,
      })),
      selectedWallLength,
    );
  }, [selectedItems, selectedWallLength]);

  const geometryWarnings = useMemo(() => {
    if (selectedWallLength == null || selectedWallLength <= 0) return [];
    const warnings: string[] = [];
    for (const item of selectedItems) {
      const label = item.label.trim() || FLIP_ITEM_KIND_LABELS[item.kind];
      const left = parseDraftNumber(item.leftText);
      const width = parseDraftNumber(item.widthText);
      const height = parseDraftNumber(item.heightText);
      const bottom = parseDraftNumber(item.bottomText);
      if (
        left != null &&
        width != null &&
        width > 0 &&
        left + width > selectedWallLength + 0.5
      ) {
        warnings.push(
          `${label} extends ${formatInches(left + width - selectedWallLength)} in past the right end of the wall.`,
        );
      }
      if (
        bottom != null &&
        height != null &&
        height > 0 &&
        bottom + height > displayCeiling + 0.5
      ) {
        warnings.push(
          `${label} extends ${formatInches(bottom + height - displayCeiling)} in above the ceiling.`,
        );
      }
      const typical = TYPICAL_WIDTH_RANGES[item.kind];
      if (typical && width != null && (width < typical.min || width > typical.max)) {
        warnings.push(
          `${label} comes out ${formatInches(width)} in wide; a normal ${FLIP_ITEM_KIND_LABELS[
            item.kind
          ].toLowerCase()} is about ${typical.min}–${typical.max} in wide. Check the typed wall length and the photo box.`,
        );
      }
    }
    return warnings;
  }, [selectedItems, selectedWallLength, displayCeiling]);

  const totalDirty = dirtyWalls.size;
  const allDetected = detectableWalls.length > 0 && missingDetectionWalls.length === 0;
  const staleWalls = walls.filter((wall) => wall.detection?.stale).length;
  const ceilingSourceLabel =
    projectCeiling != null
      ? "entered in setup"
      : selectedDetection?.ceilingSource === "ai"
        ? "AI estimate"
        : selectedDetection?.ceilingSource === "default"
          ? "default fallback"
          : "not set";

  return (
    <div className="space-y-5" data-testid="flip-layout-stage">
      <div>
        <h2 className="font-serif text-2xl font-bold">3. Detect and correct the layout</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
          The AI reads each wall photo and drafts the cabinets, doors, drawer fronts,
          end panels, appliances, sink and openings. Every number is a photo estimate
          until you check it against a tape measure. Items that need input, changed
          during calibration, or have fronts that do not fit are shown first. It will
          not invent hidden items.
        </p>
      </div>

      <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs leading-5 text-sky-950">
        AI layout detection sends each private wall photo to our AI provider only to
        read that wall&apos;s layout. The photo is still private to your account and
        is not used in marketing. Catalog checkout is not applied in this step. Phase 3 shows
        Reface vs. New Kitchen estimates from the detected layout.
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {wallValidationErrors.size > 0 && (
        <div
          role="alert"
          data-testid="flip-layout-validation-error"
          className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            Fix these measurements before saving
          </p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
            {walls
              .filter((wall) => wallValidationErrors.has(wall.id))
              .map((wall) => (
                <li key={wall.id}>
                  {wall.label}: {wallValidationErrors.get(wall.id)}
                </li>
              ))}
          </ul>
        </div>
      )}

      {kitchenShape && wallJoints && onWallJointsChange && (
        <FlipWallConnections
          shape={kitchenShape}
          walls={projectData.walls}
          joints={wallJoints}
          onChange={onWallJointsChange}
          skippedWallIds={walls
            .filter((wall) => !wallHasPhoto(wall))
            .map((wall) => wall.id)}
        />
      )}

      <Card>
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-2xl">
              <p className="flex items-center gap-2 font-semibold">
                <Sparkles className="h-4 w-4 text-[#b88a3d]" />
                AI layout detection
              </p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Wide, corner, and multi-wall photos are fine. Flip slices those shots
                into wall segments and stitches the layout. It returns wall corners
                and boxes; the server uses your tape-measured wall length before
                producing inches. If you know the ceiling height, enter it in step 1;
                otherwise the AI estimate is shown and used as the vertical scale.
              </p>
            </div>
            {!allDetected && (
              <Button
                type="button"
                onClick={detectMissingWalls}
                disabled={busy || missingDetectionWalls.length === 0}
                data-testid="flip-detect-layout"
              >
                {busy ? (
                  <Spinner className="mr-2 h-4 w-4" />
                ) : (
                  <Sparkles className="mr-2 h-4 w-4" />
                )}
                {missingDetectionWalls.length === detectableWalls.length
                  ? "Detect layout from photos"
                  : `Detect remaining walls (${missingDetectionWalls.length})`}
              </Button>
            )}
          </div>
          {detectProgress && (
            <div
              className="flex items-center gap-2 rounded-md border border-sky-200 bg-sky-50 p-2 text-xs text-sky-950"
              role="status"
              aria-live="polite"
            >
              <Spinner className="h-4 w-4" />
              Reading {detectProgress.label} ({detectProgress.index} of{" "}
              {detectProgress.total})…
            </div>
          )}
          {detectableWalls.length === 0 && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs leading-5 text-amber-950">
              Upload a photo for at least one wall on Step 1 before running detection.
            </p>
          )}
          {allDetected && (
            <p className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-2 text-xs leading-5 text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              All {detectableWalls.length} wall{detectableWalls.length === 1 ? "" : "s"} with a
              photo {detectableWalls.length === 1 ? "has" : "have"} a detected layout. Select a wall to review it, or use “Detect again” on a wall to
              refresh it.
            </p>
          )}
          {staleWalls > 0 && (
            <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs leading-5 text-amber-950">
              {staleWalls} detected wall{staleWalls === 1 ? " is" : "s are"} out of date
              because a measurement or photo changed. Run detection again on that wall
              before relying on its layout.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Kitchen walls">
        {walls.map((wall) => {
          const detection = wall.detection;
          const counts = attentionCounts(wallDraftItems(wall));
          const dirty = dirtyWalls.has(wall.id);
          const selected = selectedWall?.id === wall.id;
          let statusText = "Not detected";
          if (detection?.status === "failed") statusText = "Detection failed";
          else if (detection?.status === "complete") {
            if (detection.stale) statusText = "Out of date";
            else if (counts.needsInput > 0) statusText = `${counts.needsInput} need input`;
            else if (counts.review > 0) statusText = `${counts.review} flagged for review`;
            else if (counts.lowConfidence > 0) statusText = `${counts.lowConfidence} low confidence`;
            else statusText = "Detected";
          }
          return (
            <button
              key={wall.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setSelectedWallId(wall.id)}
              disabled={busy}
              className={`rounded-lg border px-3 py-2 text-left transition ${
                selected
                  ? "border-[#b88a3d] bg-[#fbf6ea]"
                  : "border-border bg-card hover:bg-muted/40"
              } disabled:cursor-not-allowed disabled:opacity-60`}
              data-testid="flip-layout-wall-tab"
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                {wall.label}
                <span
                  className="rounded-full border border-[#b88a3d] bg-[#fbf6ea] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[#8b6427]"
                  data-testid={`flip-layout-wall-role-${wall.id}`}
                >
                  {flipWallRoleBadge(normalizeFlipWallKind(wall.kind, wall.label), wall.label)}
                </span>
                {dirty && (
                  <span className="rounded-full bg-amber-200 px-1.5 py-0.5 text-[9px] font-bold text-amber-950">
                    UNSAVED
                  </span>
                )}
              </span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground">
                {statusText}
                {detection?.status === "complete" && detection.error
                  ? " · last attempt failed"
                  : ""}
              </span>
            </button>
          );
        })}
      </div>

      {selectedWall && selectedDetection?.status === "complete" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-serif text-xl font-bold">{selectedWall.label}</h3>
              <p className="mt-1">
                <span
                  className="inline-flex rounded-full border border-[#b88a3d] bg-[#fbf6ea] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#8b6427]"
                  data-testid="flip-layout-selected-wall-role"
                >
                  {flipWallRoleBadge(normalizeFlipWallKind(selectedWall.kind, selectedWall.label), selectedWall.label)}
                </span>
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>Tape length: {selectedWallLength != null ? `${formatInches(selectedWallLength)} in` : "not set"}</span>
                <span>·</span>
                <span>
                  Ceiling: {formatInches(displayCeiling)} in ({ceilingSourceLabel})
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  Wall corners:
                  <FlipConfidenceBadge confidence={selectedDetection.wallConfidence ?? 0} />
                </span>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => redetectWall(selectedWall)}
              disabled={busy || !selectedWallHasPhoto}
              data-testid="flip-redetect-wall"
            >
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Detect again
            </Button>
          </div>

          {selectedDetection.stale && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs leading-5 text-amber-950">
              <p className="font-semibold">Detection is out of date.</p>
              {selectedDetection.staleReasons.map((reason) => (
                <p key={reason}>{reason}</p>
              ))}
              <p className="mt-1">
                Detect this wall again to refresh the boxes and measurements.
              </p>
            </div>
          )}

          {selectedDetection.error && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs leading-5 text-rose-950">
              <p className="font-semibold">The last detection attempt failed.</p>
              <p>{selectedDetection.error}</p>
              <p className="mt-1">
                The previous detected items are still below. The message above is the
                detection error from the server.
              </p>
            </div>
          )}

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-serif text-lg">Photo and layout</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 lg:grid-cols-2">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Photo with detected boxes
                </p>
                {selectedWallPhoto ? (
                  <FlipDetectionPhoto
                    photo={selectedWallPhoto}
                    items={selectedPreviewItems}
                    wallLengthIn={selectedWallLength}
                    wallLabel={selectedWall.label}
                  />
                ) : (
                  <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
                    No wall photo is available.
                  </div>
                )}
                <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                  Boxes stay on the original photo. Numbers update as you correct them;
                  items you add without a photo box appear in the layout only.
                </p>
              </div>
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Layout preview
                </p>
                <FlipWallElevation
                  wallLengthIn={selectedWallLength}
                  wallHeightIn={displayCeiling}
                  items={selectedPreviewItems}
                />
                <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                  Drawn to the tape-measured wall size. Door and drawer fronts are listed
                  with their cabinet.
                </p>
              </div>
            </CardContent>
          </Card>

          <FlipDesignSuggestionsCard
            suggestions={selectedDesignSuggestions}
            disabled={busy}
            onApply={(suggestion) => {
              if (!selectedWall) return;
              updateWallItems(selectedWall.id, (items) =>
                applyFlipDesignSuggestion(items, suggestion),
              );
            }}
            onDismiss={(suggestion) => {
              setDismissedSuggestionIds((current) => {
                const next = new Set(current);
                next.add(suggestion.id);
                return next;
              });
            }}
          />

          <FlipPhase3ComparePanel
            comparison={phase3Comparison}
            projectGoal={intake.projectGoal}
            opening={openingDesigner}
            onOpenDesigner={(mode) => void openEditableDesigner(mode)}
            isAdmin={viewer?.role === "admin"}
            pricingTier={viewer?.pricingTier}
            layoutItems={allLayoutItems}
            isAda={intake.isAda}
            refaceMaterialId={intake.refaceMaterialId}
            onRefaceMaterialChange={(refaceMaterialId) =>
              onIntakeChange?.({ ...intake, refaceMaterialId })
            }
          />

          {selectedDetection.notes.length > 0 && (
            <details className="rounded-lg border bg-muted/20 p-3 text-xs">
              <summary className="cursor-pointer font-semibold">
                AI notes ({selectedDetection.notes.length})
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
                {selectedDetection.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </details>
          )}

          <Card>
            <CardContent className="space-y-3 p-4">
              <div>
                <p className="font-semibold">Base-run check</p>
                <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">
                  Base cabinets, tall cabinets, base fillers and base-height appliances
                  should account for the wall after real door openings are removed.
                  Windows and upper cabinets do not break the base run.
                </p>
              </div>
              {run && run.hasBaseRun ? (
                <div className="grid gap-2 text-xs sm:grid-cols-3">
                  <div className="rounded-md border bg-muted/20 p-2">
                    <p className="text-muted-foreground">Base items</p>
                    <p className="mt-0.5 font-semibold tabular-nums">
                      {formatInches(run.baseCoveredIn)} in
                    </p>
                  </div>
                  <div className="rounded-md border bg-muted/20 p-2">
                    <p className="text-muted-foreground">Target after door openings</p>
                    <p className="mt-0.5 font-semibold tabular-nums">
                      {formatInches(run.targetIn)} in
                      {run.doorWidthIn > 0 ? ` (−${formatInches(run.doorWidthIn)} in doors)` : ""}
                    </p>
                  </div>
                  <div className="rounded-md border bg-muted/20 p-2">
                    <p className="text-muted-foreground">Difference</p>
                    <p className="mt-0.5 font-semibold tabular-nums">
                      {run.gapIn > 0.001
                        ? `${formatInches(run.gapIn)} in short`
                        : run.overIn > 0.001
                          ? `${formatInches(run.overIn)} in over`
                          : "Balanced"}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                  No base run is listed on this wall yet. Add a base cabinet, filler,
                  appliance or opening below if the photo shows one.
                </p>
              )}
              {run && run.hasBaseRun && run.gapIn > 0.25 && (
                <p className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs leading-5 text-amber-950">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  The base run is {formatInches(run.gapIn)} in short of the wall. Check
                  for a missing filler, cabinet, appliance or door opening.
                </p>
              )}
              {run && run.overIn > 0.25 && (
                <p className="flex items-start gap-2 rounded-md border border-rose-300 bg-rose-50 p-2 text-xs leading-5 text-rose-950">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  The base items add up to {formatInches(run.overIn)} in more than the
                  wall. Check for a duplicate, an oversize item or an unlisted opening.
                </p>
              )}
              {geometryWarnings.length > 0 && (
                <div className="rounded-md border border-amber-300 bg-amber-50 p-2 text-xs leading-5 text-amber-950">
                  <p className="flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-4 w-4" />
                    Check these numbers against the photo
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-5">
                    {geometryWarnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="gap-3 pb-0">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle className="font-serif text-xl">Check every item</CardTitle>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Items flagged for review and low-confidence items are first. Type
                    fractions like 14 1/2. Each number can be changed; each item can be
                    deleted; add anything the AI missed.
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {selectedItems.length} item{selectedItems.length === 1 ? "" : "s"}
                    {selectedCounts.needsInput > 0
                      ? ` · ${selectedCounts.needsInput} need input`
                      : ""}
                    {selectedCounts.review > 0
                      ? ` · ${selectedCounts.review} flagged for review`
                      : ""}
                    {selectedCounts.lowConfidence > 0
                      ? ` · ${selectedCounts.lowConfidence} low confidence`
                      : ""}
                    {selectedDirty ? " · unsaved changes on this wall" : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <label className="block">
                    <span className="block text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      Add an item
                    </span>
                    <select
                      value={newItemKind}
                      onChange={(event) => setNewItemKind(event.target.value as FlipItemKind)}
                      disabled={busy}
                      className="mt-1 h-8 rounded-md border border-input bg-background px-2 text-xs"
                      aria-label="New item kind"
                      data-testid="flip-add-item-kind"
                    >
                      {FLIP_ITEM_KINDS.map((kind) => (
                        <option key={kind} value={kind}>
                          {FLIP_ITEM_KIND_LABELS[kind]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => addItem(selectedWall.id)}
                    disabled={busy}
                    data-testid="flip-add-item"
                  >
                    <Plus className="mr-1 h-4 w-4" />
                    Add item
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="mt-4">
              {sortedItems.length === 0 ? (
                <p className="rounded-md border border-dashed p-4 text-center text-xs text-muted-foreground">
                  No items are detected on this wall. Add an item above if the photo shows
                  one.
                </p>
              ) : (
                <div className="space-y-3">
                  {sortedItems.map((item) => (
                    <FlipLayoutItemCard
                      key={item.key}
                      item={item}
                      disabled={busy}
                      onChange={(patch) => patchItem(selectedWall.id, item.key, patch)}
                      onDelete={() => deleteItem(selectedWall.id, item.key)}
                      onAddFront={(kind) => addFront(selectedWall.id, item.key, kind)}
                      onPatchFront={(frontUid, patch) =>
                        patchFront(selectedWall.id, item.key, frontUid, patch)
                      }
                      onDeleteFront={(frontUid) =>
                        deleteFront(selectedWall.id, item.key, frontUid)
                      }
                    />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {selectedDirty && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => discardWall(selectedWall.id)}
                disabled={busy}
                data-testid="flip-discard-wall"
              >
                Discard this wall
              </Button>
            )}
            {totalDirty > 0 && (
              <Button
                type="button"
                variant="ghost"
                onClick={discardAll}
                disabled={busy}
                data-testid="flip-discard-layout"
              >
                Discard all unsaved changes
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => saveSelectedWall()}
              disabled={busy || !selectedDirty || selectedHasValidationError}
              data-testid="flip-save-layout-wall"
            >
              {saving?.kind === "one" && saving.wallId === selectedWall.id ? (
                <Spinner className="mr-2 h-4 w-4" />
              ) : null}
              Save this wall
            </Button>
            {totalDirty > 0 && (
              <Button
                type="button"
                onClick={() => saveAllDirtyWalls()}
                disabled={busy || dirtyHasValidationError}
                data-testid="flip-save-layout-all"
              >
                {saving?.kind === "all" ? <Spinner className="mr-2 h-4 w-4" /> : null}
                Save all changes ({totalDirty})
              </Button>
            )}
          </div>

          <div className="rounded-lg border border-border bg-muted/20 p-3 text-xs leading-5 text-muted-foreground">
            Detected windows and door openings on walls that match the room are copied
            into the designer room format when the room is first opened. Detected
            cabinets stay in Flip My Kitchen for catalog matching. The comparison
            below is an estimate from the detected doors, drawer fronts, end panels
            and boxes. Checkout is not part of this step.
          </div>
        </div>
      )}

      {selectedWall && selectedDetection?.status === "failed" && (
        <Card>
          <CardContent className="space-y-3 p-4">
            <p className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              {selectedWall.label} could not be detected
            </p>
            <p className="text-sm text-muted-foreground" data-testid="flip-detection-error">
              {selectedDetection.error ?? "The AI could not read this wall."}
            </p>
            <Button
              type="button"
              onClick={() => redetectWall(selectedWall)}
              disabled={busy || !selectedWallHasPhoto}
              data-testid="flip-detect-selected-wall"
            >
              <RefreshCw className="mr-1.5 h-4 w-4" />
              Try detection again
            </Button>
          </CardContent>
        </Card>
      )}

      {selectedWall && !selectedDetection && (
        <Card>
          <CardContent className="space-y-3 p-4">
            <p className="font-semibold">{selectedWall.label} has not been detected yet</p>
            <p className="text-sm text-muted-foreground">
              {selectedWallHasPhoto
                ? "Run detection for this wall, or use “Detect layout from photos” above to read every wall with a photo. You can add or confirm tape measurements anytime after."
                : "Upload a photo for this wall on Step 1 before running detection."}
            </p>
            <Button
              type="button"
              onClick={() => redetectWall(selectedWall)}
              disabled={busy || !selectedWallHasPhoto}
              data-testid="flip-detect-selected-wall"
            >
              <Sparkles className="mr-1.5 h-4 w-4" />
              Detect this wall
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
