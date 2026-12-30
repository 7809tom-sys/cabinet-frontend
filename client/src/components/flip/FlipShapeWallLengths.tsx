import { Input } from "@/components/ui/input";
import { parseInchInput } from "@shared/flipMyKitchen";
import type { FlipWallDraft } from "./FlipWallCard";

/** One tape measurement for each wall the shape has: two for an L, three for a U. */
export function FlipShapeWallLengths({
  walls,
  onPatch,
  onCommit,
}: {
  walls: readonly FlipWallDraft[];
  onPatch: (wallId: number, patch: Partial<FlipWallDraft>) => void;
  onCommit: () => void;
}) {
  if (walls.length === 0) return null;
  return (
    <div className="space-y-2 rounded-lg border bg-muted/20 p-3" data-testid="flip-shape-wall-lengths">
      <p className="text-sm font-semibold">
        {walls.length === 1 ? "Measure the wall" : `Measure ${walls.length === 2 ? "both" : `all ${walls.length}`} walls, corner to end`}
      </p>
      <p className="text-xs leading-5 text-muted-foreground">
        Use a tape measure and type the inches. Leave it blank and we estimate from the photo.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        {walls.map((wall) => (
          <label key={wall.id} className="text-xs font-medium">
            {wall.label}
            <Input
              aria-label={`${wall.label} tape length in inches`}
              value={wall.lengthText}
              autoComplete="off"
              placeholder="e.g. 144"
              className="mt-1 h-9"
              onChange={(event) => {
                const lengthText = event.target.value;
                const inches = parseInchInput(lengthText);
                onPatch(wall.id, { lengthText, tapeConfirmed: inches != null && inches > 0 });
              }}
              onBlur={onCommit}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
