import {
  flipConfidenceBand,
} from "@shared/flipLayout";
import { formatInches } from "@shared/flipMyKitchen";
import type { FlipLayoutPreviewItem } from "./flipLayoutDraft";
import { FlipPhoto } from "./FlipPhoto";
import type { FlipPhotoSummary } from "./FlipWallCard";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function boxClass(item: FlipLayoutPreviewItem): string {
  if (item.needsInput) return "border-fuchsia-500 bg-fuchsia-500/10";
  const band = flipConfidenceBand(item.confidence);
  if (band === "low") return "border-rose-500 bg-rose-500/10";
  if (band === "medium") return "border-amber-500 bg-amber-500/10";
  return "border-emerald-500 bg-emerald-500/10";
}

/**
 * The check-screen photo. The wall length and every AI box are drawn in the
 * original image coordinates; no generated image is created and the private
 * photo still loads only through the signed-URL component.
 */
export function FlipDetectionPhoto({
  photo,
  items,
  wallLengthIn,
  wallLabel,
  className = "",
}: {
  photo: FlipPhotoSummary;
  items: readonly FlipLayoutPreviewItem[];
  wallLengthIn: number | null;
  wallLabel: string;
  className?: string;
}) {
  const boxes = items.filter((item) => item.bbox != null);
  const hasUnconfirmed = items.some((item) => !item.tapeConfirmed);
  return (
    <div
      className={`relative overflow-hidden rounded-lg border bg-muted ${className}`}
      style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
    >
      <FlipPhoto
        photoId={photo.id}
        alt={`${wallLabel} wall photo with detected layout boxes`}
        className="absolute inset-0 h-full w-full object-contain"
      />
      <div
        className="pointer-events-none absolute left-2 top-2 flex flex-wrap items-center gap-1"
        aria-hidden="true"
      >
        <span className="rounded bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-white">
          {wallLabel}
        </span>
        {hasUnconfirmed && (
          <span className="rounded bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-amber-950">
            ESTIMATES
          </span>
        )}
      </div>
      <div aria-hidden="true">
        {boxes.map((item) => {
          const [x, y, width, height] = item.bbox!;
          const left = clamp(x, 0, 1) * 100;
          const top = clamp(y, 0, 1) * 100;
          const boxWidth = clamp(width, 0, 1 - clamp(x, 0, 1)) * 100;
          const boxHeight = clamp(height, 0, 1 - clamp(y, 0, 1)) * 100;
          if (boxWidth <= 0 || boxHeight <= 0) return null;
          const size =
            item.widthIn != null && item.heightIn != null
              ? `${item.tapeConfirmed ? "" : "≈ "}${formatInches(item.widthIn)}″ × ${formatInches(
                  item.heightIn,
                )}″`
              : "size needs input";
          return (
            <div
              key={item.key}
              className={`pointer-events-none absolute rounded-sm border-2 ${boxClass(item)}`}
              style={{ left: `${left}%`, top: `${top}%`, width: `${boxWidth}%`, height: `${boxHeight}%` }}
              title={`${item.label}: ${size}${item.needsInput ? " — needs your input" : ""}`}
            >
              <div className="absolute left-0 top-0 max-w-full">
                <div className="inline-flex max-w-full flex-col rounded-br bg-black/75 px-1.5 py-0.5 text-[9px] leading-tight text-white">
                  <span className="truncate font-semibold">{item.label}</span>
                  <span className="truncate tabular-nums text-white/85">{size}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="pointer-events-none absolute inset-x-3 bottom-3" aria-hidden="true">
        <div className="flex items-center gap-2 text-white">
          <span className="h-px flex-1 bg-white/85" />
          <span className="rounded bg-black/70 px-2 py-0.5 text-xs font-semibold tabular-nums">
            {wallLengthIn != null && wallLengthIn > 0
              ? `${formatInches(wallLengthIn)} in`
              : "Wall length not set"}
          </span>
          <span className="h-px flex-1 bg-white/85" />
        </div>
      </div>
    </div>
  );
}
