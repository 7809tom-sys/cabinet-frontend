import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AdditionalFlooringRoomsFields,
  type AdditionalFlooringRoomsDraft,
} from "@/components/surfaces/AdditionalFlooringRoomsFields";
import { normalizeAdditionalFlooringRooms, type AdditionalFlooringRoom } from "@/lib/additionalFlooringRooms";

export function AdditionalFlooringRoomsDialog({
  open,
  floorName,
  rooms,
  onOpenChange,
  onSave,
  onSkip,
}: {
  open: boolean;
  floorName: string | null;
  rooms: readonly AdditionalFlooringRoom[];
  onOpenChange: (open: boolean) => void;
  onSave: (rooms: AdditionalFlooringRoom[]) => void;
  onSkip: () => void;
}) {
  const roomsKey = rooms.map((room) => `${room.roomLabel}:${room.areaSqft}`).join("|");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="additional-flooring-rooms-dialog" className="w-[min(94vw,520px)] max-w-[520px] p-0">
        <DialogHeader className="border-b border-border px-5 py-4 sm:px-6">
          <DialogTitle>Need this same floor in other rooms?</DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            {floorName ? `${floorName} is on the kitchen floor. ` : "This floor is on the kitchen. "}
            Check any other rooms that should use the same product and layout, then enter an approximate square footage. Skip keeps the kitchen only.
          </DialogDescription>
        </DialogHeader>
        {open ? (
          <AdditionalFlooringRoomsDialogBody key={roomsKey} rooms={rooms} onSave={onSave} onSkip={onSkip} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function AdditionalFlooringRoomsDialogBody({
  rooms,
  onSave,
  onSkip,
}: {
  rooms: readonly AdditionalFlooringRoom[];
  onSave: (rooms: AdditionalFlooringRoom[]) => void;
  onSkip: () => void;
}) {
  const [draft, setDraft] = useState<AdditionalFlooringRoomsDraft>(() => ({
    rooms: normalizeAdditionalFlooringRooms(rooms),
    incomplete: false,
  }));
  return (
    <>
      <div className="max-h-[58vh] overflow-y-auto px-5 py-4 sm:px-6">
        <AdditionalFlooringRoomsFields initialRooms={rooms} onChange={setDraft} />
        {draft.incomplete && (
          <p className="mt-2 text-[11px] text-amber-800" data-testid="additional-flooring-rooms-incomplete">
            Enter square feet for each room you checked. The kitchen is already included, so it cannot be added again.
          </p>
        )}
      </div>
      <DialogFooter className="border-t border-border px-5 py-3 sm:px-6">
        <Button type="button" variant="outline" onClick={onSkip}>Skip — kitchen only</Button>
        <Button type="button" disabled={draft.incomplete} onClick={() => onSave(draft.rooms)}>Save other rooms</Button>
      </DialogFooter>
    </>
  );
}
