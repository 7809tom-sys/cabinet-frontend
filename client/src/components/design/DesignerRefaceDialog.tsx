import { useMemo } from "react";
import { FlipDoubleCheckList } from "@/components/flip/FlipDoubleCheckList";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { PlacedCabinet, RoomData } from "@/lib/design";
import { buildDesignerRefaceWalls } from "@/lib/designerReface";

export function DesignerRefaceDialog({ open, onOpenChange, placed, room, onFrontsChange }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placed: readonly PlacedCabinet[];
  room: RoomData;
  onFrontsChange: (uid: string, fronts: NonNullable<PlacedCabinet["refaceFronts"]>) => void;
}) {
  const walls = useMemo(() => (open ? buildDesignerRefaceWalls(placed, room) : []), [open, placed, room]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[96vw] overflow-y-auto sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>Reface this kitchen</DialogTitle>
          <DialogDescription>
            Every door and drawer front is ordered by its own size. Measure each piece edge to edge. Save the design to keep the sizes.
          </DialogDescription>
        </DialogHeader>
        {walls.length === 0
          ? <p className="text-sm">Add cabinets to the design first.</p>
          : <FlipDoubleCheckList walls={walls} ceilingIn={room.ceilingHeight ?? null} boxesKnown onPatch={(_wall, uid, patch) => patch.fronts && onFrontsChange(uid, patch.fronts)} />}
      </DialogContent>
    </Dialog>
  );
}
