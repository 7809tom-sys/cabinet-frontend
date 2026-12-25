import { useRef, useState } from "react";
import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { FlipAngleShotBanner } from "@/components/flip/FlipAngleShotBanner";
import { FlipPhoto } from "@/components/flip/FlipPhoto";
import { FlipCameraModal, canUseInPageCamera } from "@/components/flip/FlipCameraModal";
import {
  detectFlipPhotoAngleShot,
  detectionIndicatesAngleShot,
  FLIP_STRAIGHT_ON_SHOOTING_TIP,
  type FlipAngleShotDetectionLike,
} from "@/lib/flipAngleShot";
import { prepareFlipPhotoUpload, type PreparedFlipPhoto } from "@/lib/flipPhotoUpload";
import {
  FLIP_WALL_TYPE_OPTIONS,
  defaultFlipWallLabel,
  flipWallRoleBadge,
  formatInches,
  isFlipWallKind,
  parseInchInput,
  type FlipWallKind,
} from "@shared/flipMyKitchen";

export type FlipPhotoSummary = {
  id: number;
  wallId: number | null;
  kind: "wall" | "wide" | "corner";
  width: number;
  height: number;
};

export type FlipWallDraft = {
  id: number;
  label: string;
  kind: FlipWallKind;
  lengthText: string;
  tapeConfirmed: boolean;
};

export function FlipWallCard({
  wall,
  photo,
  onPatch,
  onCommitIdentity,
  onUpload,
  onDeletePhoto,
  onDeleteWall,
  canDeleteWall = false,
  attention = false,
  showMeasurementOverlay = false,
  detection = null,
  clientAngleShot = false,
  onClientAngleShot,
  detecting = false,
  detectWarning = null,
}: {
  wall: FlipWallDraft;
  photo?: FlipPhotoSummary;
  onPatch: (patch: Partial<FlipWallDraft>) => void;
  onCommitIdentity?: () => void;
  onUpload: (photo: PreparedFlipPhoto) => Promise<void>;
  onDeletePhoto?: () => Promise<void>;
  onDeleteWall?: () => void;
  canDeleteWall?: boolean;
  attention?: boolean;
  showMeasurementOverlay?: boolean;
  detection?: FlipAngleShotDetectionLike;
  clientAngleShot?: boolean;
  onClientAngleShot?: (angled: boolean) => void;
  detecting?: boolean;
  detectWarning?: string | null;
}) {
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [localAngleShot, setLocalAngleShot] = useState(false);
  const showAngleShotWarning =
    Boolean(photo) && (clientAngleShot || localAngleShot || detectionIndicatesAngleShot(detection));

  /** Shared by the gallery / native-camera file inputs and the in-page camera capture. */
  async function uploadSelectedFile(file: File) {
    setUploadError(null);
    setBusy(true);
    try {
      let angled = false;
      try {
        angled = await detectFlipPhotoAngleShot(file);
      } catch {
        angled = false;
      }
      const prepared = await prepareFlipPhotoUpload(file);
      await onUpload(prepared);
      setLocalAngleShot(angled);
      onClientAngleShot?.(angled);
    } catch (error) {
      const message = error instanceof Error ? error.message : "This photo could not be uploaded.";
      setUploadError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) {
      input.value = "";
      return;
    }
    try {
      await uploadSelectedFile(file);
    } finally {
      input.value = "";
    }
  }

  function handleTakePhoto() {
    if (canUseInPageCamera()) {
      setCameraOpen(true);
    } else {
      // Older browser without getUserMedia: use the native camera file input.
      cameraRef.current?.click();
    }
  }

  async function handleCameraCapture(file: File) {
    setCameraOpen(false);
    await uploadSelectedFile(file);
  }

  async function handleDeletePhoto() {
    if (!onDeletePhoto) return;
    setUploadError(null);
    setBusy(true);
    try {
      await onDeletePhoto();
      setLocalAngleShot(false);
      onClientAngleShot?.(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "This photo could not be deleted.";
      setUploadError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  const length = wall.lengthText.trim();
  const parsedLength = length ? parseInchInput(length) : null;
  const roleBadge = flipWallRoleBadge(wall.kind, wall.label);

  function handleWallTypeChange(nextKind: string) {
    if (!isFlipWallKind(nextKind)) return;
    if (nextKind === "other") {
      onPatch({
        kind: "other",
        label: wall.kind === "other" ? wall.label : "",
      });
    } else {
      onPatch({ kind: nextKind, label: defaultFlipWallLabel(nextKind) });
    }
  }

  return (
    <Card
      className={`overflow-hidden ${attention ? "border-amber-400 ring-2 ring-amber-200" : ""}`}
      data-testid={`flip-wall-${wall.id}`}
    >
      <CardContent className="space-y-4 p-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="border-[#b88a3d] bg-[#fbf6ea] text-[#8b6427]"
                data-testid={`flip-wall-role-badge-${wall.id}`}
              >
                {roleBadge}
              </Badge>
            </div>
            <label className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground" htmlFor={`flip-wall-type-${wall.id}`}>
              What is this photo?
            </label>
            <select
              id={`flip-wall-type-${wall.id}`}
              aria-label="What is this photo?"
              data-testid={`flip-wall-type-${wall.id}`}
              value={wall.kind}
              onChange={(event) => handleWallTypeChange(event.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm font-normal text-foreground"
            >
              {FLIP_WALL_TYPE_OPTIONS.map((option) => (
                <option key={option.kind} value={option.kind}>
                  {option.label}
                </option>
              ))}
            </select>
            {wall.kind === "other" && (
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground" htmlFor={`flip-wall-label-${wall.id}`}>
                  Custom label
                </label>
                <Input
                  id={`flip-wall-label-${wall.id}`}
                  data-testid={`flip-wall-custom-label-${wall.id}`}
                  value={wall.label}
                  placeholder="Name this photo"
                  onChange={(event) => onPatch({ label: event.target.value })}
                  onBlur={() => onCommitIdentity?.()}
                  className="mt-1 h-9"
                />
              </div>
            )}
          </div>
          {onDeleteWall && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Delete ${wall.label || "wall"}`}
              title={canDeleteWall ? "Delete this wall" : "Keep at least one wall"}
              disabled={!canDeleteWall || busy}
              onClick={onDeleteWall}
              className="mt-5 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>

        <div className="relative overflow-hidden rounded-lg border bg-muted/40">
          {photo ? (
            <FlipPhoto photoId={photo.id} alt={`${wall.label} photo`} className="h-48 w-full object-cover" />
          ) : (
            <div className="flex h-48 flex-col items-center justify-center gap-2 px-4 text-center text-xs text-muted-foreground">
              <ImagePlus className="h-7 w-7" />
              <span>No photo for this wall yet. Stand back and face it straight on.</span>
            </div>
          )}

          {photo && (
            <div className="pointer-events-none absolute left-2 top-2 rounded bg-black/65 px-2 py-1 text-[10px] font-semibold text-white">
              {roleBadge}
            </div>
          )}
          {photo && (
            <div
              className={`pointer-events-none absolute right-2 top-2 rounded px-2 py-1 text-[10px] font-bold tracking-wide ${
                wall.tapeConfirmed ? "bg-emerald-600 text-white" : "bg-amber-500 text-amber-950"
              }`}
            >
              {wall.tapeConfirmed ? "TAPE-CONFIRMED" : "ESTIMATE"}
            </div>
          )}

          {photo && length && (showMeasurementOverlay || wall.tapeConfirmed) && (
            <div className="pointer-events-none absolute inset-x-3 bottom-3">
              <div className="flex items-center gap-2 text-white">
                <span className="h-px flex-1 bg-white/85" />
                <span className="rounded bg-black/70 px-2 py-0.5 text-xs font-semibold tabular-nums">
                  {parsedLength != null ? formatInches(parsedLength) : length} in
                </span>
                <span className="h-px flex-1 bg-white/85" />
              </div>
            </div>
          )}
          {busy && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/35" data-testid="flip-wall-uploading">
              <Spinner className="h-6 w-6 text-white" />
              <span className="text-xs font-semibold text-white">Uploading photo…</span>
            </div>
          )}
          {!busy && detecting && (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/35"
              data-testid="flip-wall-detecting"
              role="status"
              aria-live="polite"
            >
              <Spinner className="h-6 w-6 text-white" />
              <span className="text-xs font-semibold text-white">Detecting layout...</span>
            </div>
          )}
        </div>

        {showAngleShotWarning && (
          <FlipAngleShotBanner onReupload={() => libraryRef.current?.click()} />
        )}

        <p className="text-xs leading-5 text-muted-foreground" data-testid="flip-straight-on-tip">
          {FLIP_STRAIGHT_ON_SHOOTING_TIP}
        </p>

        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={handleTakePhoto}>
            <Camera className="mr-1.5 h-3.5 w-3.5" />
            {photo ? "Retake" : "Take photo"}
          </Button>
          <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => libraryRef.current?.click()}>
            <ImagePlus className="mr-1.5 h-3.5 w-3.5" />
            {photo ? "Replace from gallery" : "Choose photo"}
          </Button>
          {photo && onDeletePhoto && (
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={handleDeletePhoto} className="text-destructive">
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              Delete photo
            </Button>
          )}
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFile}
          />
          <input
            ref={libraryRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFile}
          />
        </div>

        {cameraOpen && (
          <FlipCameraModal
            wallLabel={wall.label || "Wall"}
            onCapture={handleCameraCapture}
            onClose={() => setCameraOpen(false)}
            onFallbackGallery={() => {
              setCameraOpen(false);
              libraryRef.current?.click();
            }}
          />
        )}

        {uploadError && (
          <p role="alert" data-testid="flip-wall-upload-error" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">{uploadError}</p>
        )}

        {detectWarning && (
          <p
            role="status"
            data-testid="flip-wall-detect-warning"
            className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-950"
          >
            {detectWarning}
          </p>
        )}

        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Tape measurement (inches)
            <Input
              aria-label={`${wall.label || "Wall"} length in inches`}
              value={wall.lengthText}
              autoComplete="off"
              placeholder="e.g. 70 1/4"
              onChange={(event) => {
                const value = event.target.value;
                onPatch({
                  lengthText: value,
                  ...(value !== wall.lengthText ? { tapeConfirmed: false } : {}),
                });
              }}
              className="mt-1 h-9"
            />
          </label>
        </div>

        <label className="flex cursor-pointer items-start gap-2 text-xs leading-5 text-muted-foreground">
          <Checkbox
            checked={wall.tapeConfirmed}
            disabled={!wall.lengthText.trim()}
            onCheckedChange={(checked) => onPatch({ tapeConfirmed: checked === true })}
            className="mt-0.5"
          />
          <span>I measured this wall with a tape measure and checked this number.</span>
        </label>

        <div className="text-[11px] font-medium">
          {wall.tapeConfirmed ? (
            <span className="text-emerald-700">Tape-confirmed</span>
          ) : (
            <span className="text-amber-700">Estimate only — not tape-confirmed</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
