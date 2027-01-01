import { useMemo, useState } from "react";
import { FlipDoubleCheckList } from "@/components/flip/FlipDoubleCheckList";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { PlacedCabinet, RoomData } from "@/lib/design";
import { buildDesignerRefaceWalls } from "@/lib/designerReface";
import { NO_REFACE_DOOR, type RefaceDoorChoice } from "@/lib/refaceDoorChoice";
import type { PricingTier } from "@shared/pricingTier";
import { DesignerRefacePrice } from "./DesignerRefacePrice";
import { RefaceDoorPicker } from "./RefaceDoorPicker";
import { resolveFlipRefaceMaterials } from "@shared/flipPricingConfig";

export function DesignerRefaceDialog({ open, onOpenChange, placed, room, onFrontsChange, pricing }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placed: readonly PlacedCabinet[];
  room: RoomData;
  onFrontsChange: (uid: string, fronts: NonNullable<PlacedCabinet["refaceFronts"]>) => void;
  /** Left out where prices are hidden or belong to a store with its own markup. */
  pricing?: { tier: PricingTier; newCabinetsUsd: number | null } | null;
}) {
  const walls = useMemo(() => (open ? buildDesignerRefaceWalls(placed, room) : []), [open, placed, room]);
  // The door stays in this window. Saving it with the design would need DesignTool to keep a new field.
  const [choice, setChoice] = useState<RefaceDoorChoice>(NO_REFACE_DOOR);
  const materials = resolveFlipRefaceMaterials(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[96vw] overflow-y-auto sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>Reface this kitchen</DialogTitle>
          <DialogDescription>
            Pick the new door, then measure every door and drawer front edge to edge. A size you confirm is copied to matching pieces, but every piece stays red until you check it. Save the design to keep the sizes.
          </DialogDescription>
        </DialogHeader>
        {walls.length > 0 ? <RefaceDoorPicker choice={choice} materials={materials} onChange={setChoice} /> : null}
        {walls.length === 0
          ? <p className="text-sm">Add cabinets to the design first.</p>
          : <FlipDoubleCheckList walls={walls} ceilingIn={room.ceilingHeight ?? null} boxesKnown onPatch={(_wall, uid, patch) => patch.fronts && onFrontsChange(uid, patch.fronts)} />}
        {open && walls.length > 0 && pricing && <DesignerRefacePrice walls={walls} tier={pricing.tier} newCabinetsUsd={pricing.newCabinetsUsd} choice={choice} />}
      </DialogContent>
    </Dialog>
  );
}
