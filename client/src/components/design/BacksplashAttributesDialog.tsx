import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatEighthInches } from "@/lib/design";
import type { BacksplashExtentMode, BacksplashHeightMode, ThreeDBacksplashHit } from "./InteractiveRoom3D";

export type BacksplashAttributesDialogProps = {
  hit: ThreeDBacksplashHit | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  materialName: string | null;
  tileSize: string | null;
  heightMode: BacksplashHeightMode;
  onHeightModeChange: (mode: BacksplashHeightMode) => void;
  /** How far the tile runs along each wall. Missing means "uppers". */
  extentMode?: BacksplashExtentMode;
  onExtentChange?: (mode: BacksplashExtentMode) => void;
  onChangeTile: () => void;
  onDelete: () => void;
};

function runLabel(side: string) {
  if (side === "top") return "Back wall";
  if (side === "bottom") return "Front wall";
  if (side === "left") return "Left wall";
  if (side === "right") return "Right wall";
  return "Drawn wall";
}

export function BacksplashAttributesDialog({
  hit,
  open,
  onOpenChange,
  materialName,
  tileSize,
  heightMode,
  onHeightModeChange,
  extentMode = "uppers",
  onExtentChange,
  onChangeTile,
  onDelete,
}: BacksplashAttributesDialogProps) {
  if (!hit) return null;
  const widthIn = Math.max(0, hit.end - hit.start);
  const heightIn = Math.max(0, hit.top - hit.bottom);
  const sourceLabel = hit.source === "manual"
    ? "Added to this plan by hand."
    : "Generated from the cabinet run on this wall.";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[86dvh] overflow-y-auto sm:max-w-lg" data-testid="backsplash-attributes-dialog">
        <DialogHeader>
          <DialogTitle>Backsplash attributes</DialogTitle>
          <DialogDescription>
            <span data-testid="backsplash-attributes-source">{sourceLabel}</span>
            {" "}Change the tile or how high it runs, or remove it from this plan. Remove is undoable.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-1">
          <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/25 p-3 text-sm" data-testid="backsplash-attributes-size">
            <div>
              <span className="block text-xs text-muted-foreground">Run</span>
              <strong>{runLabel(hit.side)}</strong>
            </div>
            <div>
              <span className="block text-xs text-muted-foreground">This field</span>
              <strong>{formatEighthInches(widthIn)} wide × {formatEighthInches(heightIn)} tall</strong>
            </div>
            <div className="col-span-2">
              <span className="block text-xs text-muted-foreground">Tile</span>
              <strong>{materialName?.trim() || "No tile chosen yet"}</strong>
              {tileSize ? <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{tileSize}</span> : null}
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-sm font-medium">Height</div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Backsplash height">
              <Button
                type="button"
                size="sm"
                variant={heightMode === "standard" ? "default" : "outline"}
                aria-pressed={heightMode === "standard"}
                data-testid="backsplash-attributes-height-standard"
                onClick={() => onHeightModeChange("standard")}
              >
                Standard to uppers
              </Button>
              <Button
                type="button"
                size="sm"
                variant={heightMode === "full-height" ? "default" : "outline"}
                aria-pressed={heightMode === "full-height"}
                data-testid="backsplash-attributes-height-full"
                onClick={() => onHeightModeChange("full-height")}
              >
                Full height to ceiling
              </Button>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">Height applies to every backsplash run in this plan. Standard stops at the wall cabinets. Full height continues to the ceiling on the same supported runs.</p>
          </div>
          {onExtentChange ? (
            <div data-testid="backsplash-attributes-extent">
              <div className="mb-1.5 text-sm font-medium">Backsplash runs to:</div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Backsplash runs to">
                <Button type="button" size="sm" variant={extentMode === "uppers" ? "default" : "outline"} aria-pressed={extentMode === "uppers"} data-testid="backsplash-attributes-extent-uppers" onClick={() => onExtentChange?.("uppers")}>Upper cabinets</Button>
                <Button type="button" size="sm" variant={extentMode === "bases" ? "default" : "outline"} aria-pressed={extentMode === "bases"} data-testid="backsplash-attributes-extent-bases" onClick={() => onExtentChange?.("bases")}>End of base cabinets</Button>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">Applies to every wall in this plan. Upper cabinets stops the tile at the ends of the uppers and at window edges. End of base cabinets runs it over the whole counter to the last base cabinet.</p>
            </div>
          ) : null}
          <div>
            <Button type="button" variant="outline" data-testid="backsplash-attributes-change-tile" onClick={onChangeTile}>
              Change tile
            </Button>
            <p className="mt-1.5 text-xs text-muted-foreground">Opens the tile catalog. The tile you pick replaces the backsplash material on this plan.</p>
          </div>
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" variant="destructive" data-testid="backsplash-attributes-delete" onClick={onDelete}>
            Remove backsplash
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
