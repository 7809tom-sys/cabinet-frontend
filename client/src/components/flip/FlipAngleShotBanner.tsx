import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  FLIP_ANGLE_SHOT_REUPLOAD_HINT,
  FLIP_ANGLE_SHOT_WARNING,
} from "@/lib/flipAngleShot";

export function FlipAngleShotBanner({
  onReupload,
  reuploadLabel = "Re-upload a straight-on photo",
}: {
  onReupload?: () => void;
  reuploadLabel?: string;
}) {
  return (
    <div
      role="alert"
      data-testid="flip-angle-shot-warning"
      className="rounded-md border border-amber-400 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-950"
    >
      <p className="flex items-start gap-2 font-semibold">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
        <span>{FLIP_ANGLE_SHOT_WARNING}</span>
      </p>
      <p className="mt-1 pl-6">{FLIP_ANGLE_SHOT_REUPLOAD_HINT}</p>
      {onReupload ? (
        <div className="mt-2 pl-6">
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="border-amber-400 bg-white text-amber-950 hover:bg-amber-100"
            data-testid="flip-angle-shot-reupload"
            onClick={onReupload}
          >
            {reuploadLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
