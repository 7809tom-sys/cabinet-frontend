import { useEffect, useMemo, useRef, useState } from "react";
import { FlipDoubleCheckList } from "@/components/flip/FlipDoubleCheckList";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { PlacedCabinet, RoomData } from "@/lib/design";
import { buildDesignerRefaceWalls } from "@/lib/designerReface";
import { NO_REFACE_DOOR, loadRefaceDoorChoice, saveRefaceDoorChoice, type RefaceDoorChoice } from "@/lib/refaceDoorChoice";
import type { PricingTier } from "@shared/pricingTier";
import { DesignerRefacePrice } from "./DesignerRefacePrice";
import { RefaceDoorPicker } from "./RefaceDoorPicker";
import { resolveFlipRefaceMaterials } from "@shared/flipPricingConfig";

export function DesignerRefaceDialog({ open, onOpenChange, placed, room, onFrontsChange, pricing, saveKey = null }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placed: readonly PlacedCabinet[];
  room: RoomData;
  onFrontsChange: (uid: string, fronts: NonNullable<PlacedCabinet["refaceFronts"]>) => void;
  /** Left out where prices are hidden or belong to a store with its own markup. */
  pricing?: { tier: PricingTier; newCabinetsUsd: number | null } | null;
  /** Which design this is, so its door pick is kept on this device and not shown on another kitchen. */
  saveKey?: string | null;
}) {
  const walls = useMemo(() => (open ? buildDesignerRefaceWalls(placed, room) : []), [open, placed, room]);
  // The door pick is kept on this device. The sizes are part of the cabinets and save with the design.
  const [choice, setChoice] = useState<RefaceDoorChoice>(() => (saveKey ? loadRefaceDoorChoice(saveKey) : NO_REFACE_DOOR));
  const shownFor = useRef<{ key: string; cabinets: Set<string> } | null>(null);
  useEffect(() => {
    if (!open || !saveKey) return;
    const last = shownFor.current;
    let next = loadRefaceDoorChoice(saveKey);
    // Saving a draft gives the same kitchen a new key, so its door pick moves along.
    if (last && last.key !== saveKey && !next.door && !next.finish && placed.some((item) => last.cabinets.has(item.uid))) {
      next = loadRefaceDoorChoice(last.key);
      saveRefaceDoorChoice(saveKey, next);
    }
    shownFor.current = { key: saveKey, cabinets: new Set(placed.map((item) => item.uid)) };
    setChoice(next);
    // Only a new window or another design reloads the pick, not each typed size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, saveKey]);
  const pickDoor = (next: RefaceDoorChoice) => {
    setChoice(next);
    if (saveKey) saveRefaceDoorChoice(saveKey, next);
  };
  const materials = resolveFlipRefaceMaterials(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[96vw] overflow-y-auto sm:max-w-6xl">
        <DialogHeader>
          <DialogTitle>Reface this kitchen</DialogTitle>
          <DialogDescription>
            Pick the new door, then measure every door and drawer front edge to edge. Typical sizes are filled in to start, but every piece stays red until you confirm it. Your work saves by itself on this device. Save the design to open the sizes on another one.
          </DialogDescription>
        </DialogHeader>
        {walls.length > 0 ? <RefaceDoorPicker choice={choice} materials={materials} onChange={pickDoor} /> : null}
        {walls.length === 0
          ? <p className="text-sm">Add cabinets to the design first.</p>
          : <FlipDoubleCheckList walls={walls} ceilingIn={room.ceilingHeight ?? null} boxesKnown onPatch={(_wall, uid, patch) => patch.fronts && onFrontsChange(uid, patch.fronts)} />}
        {open && walls.length > 0 && pricing && <DesignerRefacePrice walls={walls} tier={pricing.tier} newCabinetsUsd={pricing.newCabinetsUsd} choice={choice} />}
      </DialogContent>
    </Dialog>
  );
}
