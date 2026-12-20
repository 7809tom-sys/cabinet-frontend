import { useEffect, useState, type ReactNode } from "react";
import { Bath, CookingPot, DoorClosed, Ruler, type LucideIcon } from "lucide-react";

export type RoomLayoutPopupRoom = "bathroom" | "kitchen" | "closet";

export const ROOM_LAYOUT_POPUP_ROOMS: ReadonlyArray<{ id: RoomLayoutPopupRoom; label: string; icon: LucideIcon }> = [
  { id: "bathroom", label: "Bathroom", icon: Bath },
  { id: "kitchen", label: "Kitchen", icon: CookingPot },
  { id: "closet", label: "Closet", icon: DoorClosed },
];

interface Props {
  /** The existing bathroom template section, unchanged in behavior. */
  bathroom: ReactNode;
  /** The existing kitchen layout choices (RoomLayoutStarter), unchanged in behavior. */
  kitchen: ReactNode;
  /** The existing closet template section, unchanged in behavior. */
  closet: ReactNode;
  /** Same opener and same enabled/title state the designer's Auto-Design buttons use. */
  autoDesign?: { onClick: () => void; enabled: boolean; title?: string; note?: string | null; anchorNote?: string | null };
  /** Lets the dialog grow a little once a room's choices are open. */
  onRoomChange?: (room: RoomLayoutPopupRoom | null) => void;
  /** Closet is planned in Closet Studio; choosing it leaves the kitchen Designer. */
  onClosetSelect?: () => void;
}

/**
 * Opens collapsed: only Bathroom, Kitchen and Closet tiles. Choosing one
 * expands that room's existing layout choices. Auto-Design (kitchen only) is the
 * LAST step of the Kitchen section: it sits under the room shapes and starter
 * layouts, so the room plan and the door style come first and Auto-Design lays
 * out the cabinets and the outline on that plan (Tom, Nov 26 2026).
 */
export function RoomLayoutPopupPicker({ bathroom, kitchen, closet, autoDesign, onRoomChange, onClosetSelect }: Props) {
  const [open, setOpen] = useState<RoomLayoutPopupRoom | null>(null);
  const body: Record<RoomLayoutPopupRoom, ReactNode> = { bathroom, kitchen, closet };
  useEffect(() => {
    onRoomChange?.(open);
  }, [open, onRoomChange]);
  return (
    <div data-testid="room-layout-popup-picker" className="space-y-2">
      <div role="group" aria-label="Choose a room" className="grid grid-cols-3 gap-1.5">
        {ROOM_LAYOUT_POPUP_ROOMS.map((room) => {
          const expanded = open === room.id;
          const Icon = room.icon;
          return (
            <button
              key={room.id}
              type="button"
              data-testid={`room-layout-popup-${room.id}`}
              aria-expanded={expanded}
              aria-controls={`room-layout-popup-panel-${room.id}`}
              onClick={() => {
                if (room.id === "closet" && onClosetSelect) {
                  onClosetSelect();
                  return;
                }
                setOpen(room.id);
              }}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold leading-4 text-[#192432] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#192432] ${expanded ? "border-[#192432] bg-[#f3efe6]" : "border-slate-300 bg-white hover:bg-slate-50"}`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {room.label}
            </button>
          );
        })}
      </div>
      {open && (
        <div id={`room-layout-popup-panel-${open}`} data-testid={`room-layout-popup-panel-${open}`} role="region" aria-label={`${ROOM_LAYOUT_POPUP_ROOMS.find((r) => r.id === open)?.label} layouts`} className="space-y-2">
          {body[open]}
          {open === "kitchen" && autoDesign && (
            <div data-testid="room-layout-popup-auto-design-wrap" className="w-fit max-w-full space-y-1 rounded-md border border-[#d4a75a]/70 bg-[#fff8e8]/60 px-2 py-1.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="shrink-0 rounded bg-[#d4a75a]/20 px-1.5 py-0.5 text-[10px] font-bold uppercase leading-4 tracking-wide text-[#765416]">Last step</span>
                <button
                  type="button"
                  data-testid="room-layout-popup-auto-design"
                  onClick={autoDesign.onClick}
                  disabled={!autoDesign.enabled}
                  title={autoDesign.title}
                  aria-label="Auto-Design"
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#d4a75a] bg-white px-2 py-1 text-xs font-semibold leading-4 text-[#765416] transition-colors hover:bg-[#fff8e8] disabled:opacity-60"
                >
                  <Ruler className="h-3.5 w-3.5" aria-hidden="true" /> Auto-Design
                </button>
                <p className="text-xs leading-4 text-[#765416]">Fills this plan once your door style is set.</p>
              </div>
              {autoDesign.anchorNote && <p data-testid="room-layout-popup-auto-design-anchor-note" className="text-xs leading-4 text-[#765416]">{autoDesign.anchorNote}</p>}
              {!autoDesign.enabled && autoDesign.note && <p className="text-xs font-medium leading-4 text-amber-800">{autoDesign.note}</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
